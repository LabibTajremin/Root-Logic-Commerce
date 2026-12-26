'use server'

import type { Media } from '@/modules/media'
import { act, type ActionState } from '../act'
import { unstage } from '../staged'

// name/logo are inputs of both forms, so `get` never returns null. No file picked = no id.
const logoOf = async (form: FormData, media: Media, storeId: string) => {
  const file = form.get('logo') as File
  if (file.size === 0) return undefined
  return (await media.upload(storeId, 'logo', new Uint8Array(await file.arrayBuffer()))).id
}

export async function addBrand(_: ActionState, sent: FormData) {
  return act('products.manage', async ({ catalog, media, store }) => {
    const form = await unstage(sent, media, store.id)
    const logoId = await logoOf(form, media, store.id)
    await catalog.createBrand(store.id, { name: form.get('name') as string, logoId })
  })
}

export async function updateBrand(_: ActionState, sent: FormData) {
  return act('products.manage', async ({ catalog, media, store }) => {
    const form = await unstage(sent, media, store.id)
    const id = String(form.get('id'))
    if (form.get('archive')) await catalog.archiveBrand(store.id, id)
    else {
      // No file picked keeps the current logo.
      const logoId = await logoOf(form, media, store.id)
      await catalog.updateBrand(store.id, id, { name: form.get('name') as string, logoId })
    }
    return '/admin/brands'
  })
}
