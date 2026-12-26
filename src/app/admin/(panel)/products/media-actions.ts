'use server'

import { act, type ActionState } from '../act'
import { unstage } from '../staged'
import { uploadPhotos } from './colours'

// productId/mediaId/link/file are inputs of the image forms, so `get` never returns null.
const text = (f: FormData, k: string) => f.get(k) as string

export async function uploadImage(_: ActionState, sent: FormData) {
  return act('products.manage', async ({ media, store }) => {
    const form = await unstage(sent, media, store.id)
    for (const m of await uploadPhotos(media, store.id, form.getAll('file') as File[]))
      await media.attach(store.id, text(form, 'productId'), m)
  })
}

export async function addDriveImage(_: ActionState, form: FormData) {
  return act('products.manage', async ({ media, store }) => {
    const m = await media.addDriveLink(store.id, text(form, 'link'))
    await media.attach(store.id, text(form, 'productId'), m.id)
  })
}

export async function removeImage(_: ActionState, form: FormData) {
  return act('products.manage', ({ media, store }) =>
    media.detach(store.id, text(form, 'productId'), text(form, 'mediaId')),
  )
}
