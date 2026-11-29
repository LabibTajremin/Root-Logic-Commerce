import { z } from 'zod'
import { DomainError } from '@/modules/shared'
import { productContent } from './content'

export type CategoryNode = { id: string; parentId: string | null }

// Moving a category under one of its own descendants would orphan the subtree.
export const assertNoCycle = (all: CategoryNode[], id: string, parentId: string | null) => {
  const parentOf = new Map(all.map((c) => [c.id, c.parentId]))
  for (let p = parentId; p; p = parentOf.get(p) ?? null) {
    if (p === id) throw new DomainError('category.cycle')
  }
}

export const toSortOrders = (orderedIds: string[]) =>
  orderedIds.map((id, i) => ({ id, sortOrder: i }))

const money = z.number().int().nonnegative()

export const badgeTones = ['accent', 'success', 'danger', 'neutral'] as const
export type BadgeTone = (typeof badgeTones)[number]
/** A3: the owner's own label on a product ("New", "Best seller", "Organic"). */
export const productBadge = z.object({
  text: z.string().trim().min(1).max(24),
  tone: z.enum(badgeTones),
})

export const productInput = z
  .object({
    name: z.string().trim().min(1).max(200),
    slug: z
      .string()
      .regex(/^[a-z0-9-]+$/)
      .max(80)
      .optional(),
    description: z.string().max(5000).default(''),
    price: money,
    compareAtPrice: money.nullable().default(null),
    costPrice: money.default(0),
    // Below zero only after pre-orders (A13) were confirmed.
    stock: z.number().int().min(-1_000_000).default(0),
    lowStockThreshold: z.number().int().nonnegative().default(5),
    // C7: quantity bounds per order line (null = none).
    minQty: z.number().int().positive().nullable().default(null),
    maxQty: z.number().int().positive().nullable().default(null),
    // A13: orderable at 0 stock, with the owner's "ships in …" text.
    preOrder: z.boolean().default(false),
    preOrderNote: z.string().trim().max(80).default(''),
    sku: z.string().trim().max(64).nullable().default(null),
    status: z.enum(['draft', 'active', 'archived']).default('draft'),
    categoryId: z.uuid().nullable().default(null),
    brandId: z.uuid().nullable().default(null),
    sizeChartId: z.uuid().nullable().default(null),
    // A8: the owner’s own picks; empty means automatic.
    relatedIds: z.array(z.uuid()).max(12).default([]),
    fbtIds: z.array(z.uuid()).max(4).default([]),
    videoUrl: z.url().nullable().default(null),
    seoTitle: z.string().max(70).nullable().default(null),
    seoDescription: z.string().max(170).nullable().default(null),
    badge: productBadge.nullable().default(null),
    content: productContent,
  })
  .refine((p) => p.compareAtPrice === null || p.compareAtPrice > p.price, {
    path: ['compareAtPrice'],
    message: 'compare-at price must be higher than price',
  })

export type ProductInput = z.input<typeof productInput>
export type ProductData = z.output<typeof productInput>

export const categoryInput = z.object({
  name: z.string().trim().min(1).max(120),
  slug: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .max(80)
    .optional(),
  parentId: z.uuid().nullable().default(null),
  sizeChartId: z.uuid().nullable().default(null),
  seoTitle: z.string().max(70).nullable().default(null),
  seoDescription: z.string().max(170).nullable().default(null),
})
export type CategoryInput = z.input<typeof categoryInput>

/** A2: a brand shoppers can filter by; the logo is an uploaded media id. */
export const brandInput = z.object({
  name: z.string().trim().min(1).max(120),
  logoId: z.uuid().nullable().optional(),
})
export type BrandInput = z.input<typeof brandInput>
