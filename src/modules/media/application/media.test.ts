import { describe, expect, it, vi } from 'vitest'
import { DomainError } from '@/modules/shared'
import { createMedia, servedWidths } from './media'
import type { MediaRepo, MediaRow } from './ports'

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, ...new Array(60).fill(1)])
const DRIVE_ID = '1AbCdEfGhIjKlMnOpQrStUvWxYz012345'

const setup = (quotaBytes = 10_000, put?: (k: string, d: Uint8Array) => Promise<void>) => {
  const rows: (MediaRow & { storeId: string })[] = []
  const links: { productId: string; mediaId: string; optionValue: string | null }[] = []
  const files = new Map<string, Uint8Array>()
  const repo: MediaRepo = {
    usedBytes: async (s) => rows.filter((r) => r.storeId === s).reduce((n, r) => n + r.bytes, 0),
    insert: async (s, m) => {
      const r = { ...m, id: `m${rows.length}`, storeId: s }
      rows.push(r)
      return r
    },
    get: async (s, id) => rows.find((r) => r.storeId === s && r.id === id) ?? null,
    attach: async (s, productId, mediaId, optionValue) =>
      productId !== 'other' && rows.some((r) => r.id === mediaId && r.storeId === s)
        ? (links.push({ productId, mediaId, optionValue }), true)
        : false,
    detach: async (_s, productId, mediaId) => {
      links.splice(
        links.findIndex((l) => l.productId === productId && l.mediaId === mediaId),
        1,
      )
    },
    forProducts: async (_s, ids) =>
      links
        .filter((l) => ids.includes(l.productId))
        .map((l) => ({
          productId: l.productId,
          optionValue: l.optionValue,
          media: rows.find((r) => r.id === l.mediaId)!,
        })),
  }
  const media = createMedia({
    repo,
    storage: {
      put: put ?? (async (k, d) => void files.set(k, d)),
      get: async (k) => files.get(k) ?? null,
    },
    images: {
      process: async (_d, widths) => ({
        width: 800,
        dominantColor: '#aabbcc',
        variants: widths(800).map((w) => ({ width: w, data: new Uint8Array(w / 10) })),
      }),
    },
    drive: {
      fetch: async (id, w) => ({
        data: new TextEncoder().encode(`${id}@${w}`),
        type: 'image/jpeg',
      }),
    },
    quotaBytes,
    videoMaxBytes: 100,
    newId: () => 'uuid',
  })
  return { media, files, links }
}

describe('media', () => {
  it('stores WebP variants, records size and colour, and serves the nearest width', async () => {
    const { media, files } = setup()
    const m = await media.upload('s1', 'product', PNG)
    expect(m).toMatchObject({
      kind: 'upload',
      ref: 's1/uuid',
      width: 800,
      bytes: 96,
      dominantColor: '#aabbcc',
    })
    expect([...files.keys()]).toEqual(['s1/uuid/320.webp', 's1/uuid/640.webp'])
    expect(await media.read('s1', m.id, 400)).toEqual({
      data: files.get('s1/uuid/640.webp'),
      type: 'image/webp',
    })
    expect((await media.read('s1', m.id, 3000))!.data).toBe(files.get('s1/uuid/640.webp'))
    expect(await media.read('s2', m.id, 320)).toBeNull()
    files.clear()
    expect(await media.read('s1', m.id, 320)).toBeNull()
    expect(await media.usage('s1')).toEqual({ used: 96, quota: 10_000 })
  })

  it('blocks uploads once the store quota is used up', async () => {
    const { media } = setup(96)
    await media.upload('s1', 'product', PNG)
    await expect(media.upload('s1', 'product', PNG)).rejects.toThrow('media.quota_full')
    await media.upload('s2', 'logo', PNG)
  })

  it('turns a storage outage into a readable error and logs the cause', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const down = setup(10_000, async () => {
      throw new Error('S3 PUT failed: 403')
    })
    await expect(down.media.upload('s1', 'product', PNG)).rejects.toThrow('media.storage_failed')
    expect(log).toHaveBeenCalledWith('[media storage]', new Error('S3 PUT failed: 403'))
    log.mockRestore()
    // The store's own readable errors (e.g. a full disk) pass through unchanged.
    const full = setup(10_000, async () => {
      throw new DomainError('media.disk_full')
    })
    await expect(full.media.upload('s1', 'product', PNG)).rejects.toThrow('media.disk_full')
  })

  it('accepts Drive links and proxies them at Drive-sized widths', async () => {
    const { media } = setup()
    await expect(media.addDriveLink('s1', 'https://example.com/x')).rejects.toThrow(
      'media.drive_link',
    )
    const m = await media.addDriveLink('s1', `https://drive.google.com/file/d/${DRIVE_ID}/view`)
    expect(m).toMatchObject({ kind: 'gdrive', ref: DRIVE_ID, bytes: 0, dominantColor: '#E5E7EB' })
    expect(servedWidths(m)).toEqual([320, 640, 1024, 1600])
    expect(new TextDecoder().decode((await media.read('s1', m.id, 700))!.data)).toBe(
      `${DRIVE_ID}@1024`,
    )
  })

  it('attaches only this store’s media to products and detaches them', async () => {
    const { media, links } = setup()
    const m = await media.upload('s1', 'product', PNG)
    await media.attach('s1', 'p1', m.id)
    await expect(media.attach('s2', 'p1', m.id)).rejects.toThrow('media.not_found')
    await expect(media.attach('s1', 'other', m.id)).rejects.toThrow('media.not_found')
    expect(await media.forProducts('s1', ['p1'])).toEqual([
      { productId: 'p1', optionValue: null, media: m },
    ])
    await media.detach('s1', 'p1', m.id)
    expect(links).toEqual([])
  })

  it('stores videos as uploaded and serves them whole', async () => {
    const { media, files } = setup()
    const mp4 = new Uint8Array([0, 0, 0, 0x20, 0x66, 0x74, 0x79, 0x70, 1, 2])
    const v = await media.uploadVideo('s1', mp4)
    expect(v).toMatchObject({ kind: 'video', ref: 's1/uuid.mp4', bytes: 10 })
    expect(await media.read('s1', v.id, 0)).toEqual({ data: mp4, type: 'video/mp4' })
    files.clear()
    expect(await media.read('s1', v.id, 0)).toBeNull()
  })

  it('puts a file sent in parts back together in order, then frees the parts', async () => {
    const { media, files } = setup()
    await media.stage('s1', 'upload-1', 1, new Uint8Array([3, 4]))
    await media.stage('s1', 'upload-1', 0, new Uint8Array([1, 2]))
    expect(await media.unstage('s1', 'upload-1', 2)).toEqual(new Uint8Array([1, 2, 3, 4]))
    expect(files.get('s1/staged/upload-1/0')).toEqual(new Uint8Array())
    // A missing part, another store's parts, a bad id or place, or an oversized part are refused.
    await expect(media.unstage('s1', 'upload-1', 3)).rejects.toThrow('media.upload_part')
    await expect(media.unstage('s2', 'upload-1', 1)).rejects.toThrow('media.upload_part')
    const part = new Uint8Array(1)
    for (const [id, i] of [
      ['../x', 0],
      ['upload-1', 0.5],
      ['upload-1', -1],
      ['upload-1', 64],
    ] as const)
      await expect(media.stage('s1', id, i, part)).rejects.toThrow('media.upload_part')
    await expect(
      media.stage('s1', 'upload-1', 0, new Uint8Array(3.5 * 1024 * 1024 + 1)),
    ).rejects.toThrow('media.upload_part')
  })

  it('a new photo of a colour takes the place of that colour’s old one', async () => {
    const { media } = setup()
    const add = async (colour?: string) => {
      const m = await media.upload('s1', 'product', PNG)
      await media.attach('s1', 'p', m.id, colour)
      return m.id
    }
    const main = await add()
    await add('Black')
    const [grey, black] = [await add('Grey'), await add('Black')]
    const now = await media.forProducts('s1', ['p'])
    expect(now.map((r) => [r.media.id, r.optionValue])).toEqual([
      [main, null],
      [grey, 'Grey'],
      [black, 'Black'],
    ])
  })
})
