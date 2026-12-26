'use server'

import { contentFromText, type BadgeTone } from '@/modules/catalog'
import { act, type ActionState } from '../act'
import { writeFor } from '../ai/write'
import { unstage } from '../staged'
import { readColours, uploadPhotos } from './colours'

// Every key below is an input of the product form, so `get` never returns null here.
const field = (f: FormData, k: string) => f.get(k) as string
const whole = (s: string) => (s === '' ? null : Number(s))
const minor = (s: string) => (s === '' ? null : Math.round(Number(s) * 100))

const readProduct = (f: FormData) => ({
  name: field(f, 'name'),
  slug: field(f, 'slug') || undefined,
  description: field(f, 'description'),
  // The field is required; a blank tampered value stays null and fails validation.
  price: minor(field(f, 'price')) as number,
  compareAtPrice: minor(field(f, 'compareAtPrice')),
  costPrice: minor(field(f, 'costPrice')) ?? 0,
  stock: Number(field(f, 'stock')),
  lowStockThreshold: Number(field(f, 'lowStockThreshold')),
  minQty: whole(field(f, 'minQty')),
  maxQty: whole(field(f, 'maxQty')),
  preOrder: field(f, 'preOrder') === 'on',
  preOrderNote: field(f, 'preOrderNote'),
  sku: field(f, 'sku') || null,
  status: field(f, 'status') as 'draft' | 'active' | 'archived',
  categoryId: field(f, 'categoryId') || null,
  brandId: field(f, 'brandId') || null,
  sizeChartId: field(f, 'sizeChartId') || null,
  relatedIds: f.getAll('relatedIds').map(String),
  fbtIds: f.getAll('fbtIds').map(String),
  seoTitle: field(f, 'seoTitle') || null,
  seoDescription: field(f, 'seoDescription') || null,
  // An empty badge text means "no badge".
  badge: field(f, 'badgeText').trim()
    ? { text: field(f, 'badgeText'), tone: field(f, 'badgeTone') as BadgeTone }
    : null,
  content: contentFromText({
    specs: field(f, 'tab-specs'),
    howTo: field(f, 'tab-howTo'),
    faq: field(f, 'tab-faq'),
    benefits: field(f, 'tab-benefits'),
    whyBuy: field(f, 'tab-whyBuy'),
  }),
})

export async function saveProduct(_: ActionState, sent: FormData) {
  return act('products.manage', async ({ catalog, media, store, t }) => {
    const form = await unstage(sent, media, store.id)
    const id = form.get('id') as string | null
    const data = readProduct(form)
    if (id) await catalog.updateProduct(store.id, id, data)
    else {
      // Files first: a photo the shop can't use stops here, before there is a product to repeat.
      const photos = await uploadPhotos(media, store.id, form.getAll('photos') as File[])
      const colours = await readColours(form, media, store.id)
      const p = await catalog.createProduct(store.id, data)
      for (const m of photos) await media.attach(store.id, p.id, m)
      if (colours.length > 0) await catalog.addColours(store.id, p.id, colours, t('colours.option'))
      for (const c of colours) if (c.photoId) await media.attach(store.id, p.id, c.photoId, c.name)
    }
    return '/admin/products'
  })
}

export async function reorderProducts(ids: string[]) {
  return act('products.manage', ({ catalog, store }) => catalog.reorderProducts(store.id, ids))
}

/** I6: writing help for this editor. */
export async function writeProductCopy(input: Record<string, string>) {
  return writeFor(input)
}
