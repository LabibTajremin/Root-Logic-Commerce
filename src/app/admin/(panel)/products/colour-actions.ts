'use server'

import { DomainError } from '@/modules/shared'
import { act, type ActionState } from '../act'
import { unstage } from '../staged'
import { readColours, uploadPhotos } from './colours'

// Every key read here is an input of the colour forms, so `get` never returns null.
const text = (f: FormData, k: string) => f.get(k) as string

export async function addColours(_: ActionState, sent: FormData) {
  return act('products.manage', async ({ catalog, media, store, t }) => {
    const form = await unstage(sent, media, store.id)
    const id = text(form, 'productId')
    const colours = await readColours(form, media, store.id)
    if (colours.length === 0) throw new DomainError('colours.name')
    await catalog.addColours(store.id, id, colours, t('colours.option'))
    for (const c of colours) if (c.photoId) await media.attach(store.id, id, c.photoId, c.name)
  })
}

export async function setColourPhoto(_: ActionState, sent: FormData) {
  return act('products.manage', async ({ media, store }) => {
    const form = await unstage(sent, media, store.id)
    const [photo] = await uploadPhotos(media, store.id, [form.get('file') as File])
    await media.attach(store.id, text(form, 'productId'), photo!, text(form, 'colour'))
  })
}

export async function removeColour(_: ActionState, form: FormData) {
  return act('products.manage', ({ catalog, store }) =>
    catalog.removeColour(store.id, text(form, 'productId'), text(form, 'colour')),
  )
}
