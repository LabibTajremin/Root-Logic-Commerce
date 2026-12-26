import type { Media } from '@/modules/media'

const bytes = async (f: File) => new Uint8Array(await f.arrayBuffer())

/** Uploads the picked files one by one (sharp is memory-hungry); nothing picked = none. */
export const uploadPhotos = async (media: Media, storeId: string, files: File[]) => {
  const ids: string[] = []
  for (const f of files.filter((x) => x.size > 0))
    ids.push((await media.upload(storeId, 'product', await bytes(f))).id)
  return ids
}

/** The colour rows of a form: named ones only, each photo uploaded. */
export const readColours = async (form: FormData, media: Media, storeId: string) => {
  const [stocks, photos] = [form.getAll('colourStock'), form.getAll('colourPhoto') as File[]]
  const rows = []
  for (const [i, v] of form.getAll('colourName').entries()) {
    const name = String(v).trim()
    if (!name) continue
    const [photoId] = await uploadPhotos(media, storeId, [photos[i]!])
    rows.push({ name, stock: Number(stocks[i]), photoId })
  }
  return rows
}
