import { DomainError } from '@/modules/shared'
import {
  STAGE_PART_MAX,
  assertStagePart,
  assertUpload,
  assertVideo,
  parseDriveLink,
  variantWidths,
  type UploadPurpose,
} from '../domain/media'
import type { DrivePort, ImagePort, MediaRepo, MediaRow, StoragePort } from './ports'

type Deps = {
  repo: MediaRepo
  storage: StoragePort
  images: ImagePort
  drive: DrivePort
  quotaBytes: number
  videoMaxBytes: number
  newId: () => string
}

const DRIVE_WIDTHS = [320, 640, 1024, 1600]
const DRIVE_PLACEHOLDER = '#E5E7EB'

/** Widths a client may request for this media (srcset candidates). */
export const servedWidths = (m: Pick<MediaRow, 'kind' | 'width'>) =>
  m.kind === 'upload' ? variantWidths(m.width!) : DRIVE_WIDTHS

export const createMedia = ({
  repo,
  storage,
  images,
  drive,
  quotaBytes,
  videoMaxBytes,
  newId,
}: Deps) => {
  // A cloud store that is down or misconfigured says so in words; the raw cause goes to the log.
  const save = async (key: string, data: Uint8Array) => {
    try {
      await storage.put(key, data)
    } catch (e) {
      if (e instanceof DomainError) throw e
      console.error('[media storage]', e)
      throw new DomainError('media.storage_failed')
    }
  }
  return {
    async upload(storeId: string, purpose: UploadPurpose, data: Uint8Array) {
      assertUpload(purpose, data, await repo.usedBytes(storeId), quotaBytes)
      const img = await images.process(data, variantWidths)
      const ref = `${storeId}/${newId()}`
      for (const v of img.variants) await save(`${ref}/${v.width}.webp`, v.data)
      return repo.insert(storeId, {
        kind: 'upload',
        ref,
        width: img.width,
        bytes: img.variants.reduce((s, v) => s + v.data.byteLength, 0),
        dominantColor: img.dominantColor,
      })
    },

    async uploadVideo(storeId: string, data: Uint8Array) {
      const ext = assertVideo(data, videoMaxBytes, await repo.usedBytes(storeId), quotaBytes)
      const ref = `${storeId}/${newId()}.${ext}`
      await save(ref, data)
      return repo.insert(storeId, {
        kind: 'video',
        ref,
        width: null,
        bytes: data.byteLength,
        dominantColor: '#000000',
      })
    },

    async stage(storeId: string, uploadId: string, index: number, data: Uint8Array) {
      assertStagePart(uploadId, index)
      if (data.byteLength > STAGE_PART_MAX) throw new DomainError('media.upload_part')
      await save(`${storeId}/staged/${uploadId}/${index}`, data)
    },

    /** The parts put back together, in order; their space is freed once read. */
    async unstage(storeId: string, uploadId: string, parts: number) {
      assertStagePart(uploadId, parts - 1)
      const keys = Array.from({ length: parts }, (_, i) => `${storeId}/staged/${uploadId}/${i}`)
      const chunks = await Promise.all(keys.map((k) => storage.get(k)))
      if (chunks.includes(null)) throw new DomainError('media.upload_part')
      for (const k of keys) await save(k, new Uint8Array())
      const out = new Uint8Array(chunks.reduce((n, c) => n + c!.byteLength, 0))
      chunks.reduce((at, c) => (out.set(c!, at), at + c!.byteLength), 0)
      return out
    },

    async addDriveLink(storeId: string, link: string) {
      const id = parseDriveLink(link)
      if (!id) throw new DomainError('media.drive_link')
      return repo.insert(storeId, {
        kind: 'gdrive',
        ref: id,
        width: null,
        bytes: 0,
        dominantColor: DRIVE_PLACEHOLDER,
      })
    },

    usage: async (storeId: string) => ({ used: await repo.usedBytes(storeId), quota: quotaBytes }),
    /** With an `optionValue` (a colour), the photo takes the place of that colour's old one. */
    async attach(
      storeId: string,
      productId: string,
      mediaId: string,
      optionValue: string | null = null,
    ) {
      const old = optionValue
        ? (await repo.forProducts(storeId, [productId])).filter(
            (p) => p.optionValue === optionValue,
          )
        : []
      if (!(await repo.attach(storeId, productId, mediaId, optionValue)))
        throw new DomainError('media.not_found')
      for (const p of old) await repo.detach(storeId, productId, p.media.id)
    },
    detach: (storeId: string, productId: string, mediaId: string) =>
      repo.detach(storeId, productId, mediaId),
    forProducts: (storeId: string, productIds: string[]) => repo.forProducts(storeId, productIds),

    /** Bytes for /api/media: the smallest stored variant at least `width` wide (else the largest). */
    async read(storeId: string, id: string, width: number) {
      const m = await repo.get(storeId, id)
      if (!m) return null
      if (m.kind === 'video') {
        const data = await storage.get(m.ref)
        return data && { data, type: `video/${m.ref.split('.').pop()}` }
      }
      const ws = servedWidths(m)
      const w = ws.find((x) => x >= width) ?? ws.at(-1)!
      if (m.kind === 'gdrive') return drive.fetch(m.ref, w)
      const data = await storage.get(`${m.ref}/${w}.webp`)
      return data && { data, type: 'image/webp' }
    },
  }
}

export type Media = ReturnType<typeof createMedia>
