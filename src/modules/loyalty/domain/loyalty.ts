import { z } from 'zod'

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

/** C8: a gift card the owner issues (or sells and records). */
export const giftCardInput = z.object({
  amount: z.number().int().min(100).max(10_000_000),
  note: z.string().trim().max(120).default(''),
  expiresOn: day.nullable().default(null),
})
export type GiftCardInput = z.input<typeof giftCardInput>

/** What a shopper types: case, spaces and dashes do not matter. */
export const normalizeCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '')
/** 12 characters shown as XXXX-XXXX-XXXX. */
export const formatCode = (raw: string) => raw.match(/.{1,4}/g)!.join('-')

/** C9: points per ৳100 spent, what one point is worth (poisha) and when points lapse. */
export const pointsSchema = z
  .object({
    on: z.boolean().default(false),
    earnPer100: z.coerce.number().int().min(0).max(1000).default(1),
    pointValue: z.coerce.number().int().min(1).max(10_000).default(100),
    // 0: points never lapse.
    expiryDays: z.coerce.number().int().min(0).max(3650).default(365),
  })
  .prefault({})
export type PointsRule = z.infer<typeof pointsSchema>

/** Points a delivered order earns. */
export const pointsEarned = (total: number, r: PointsRule) =>
  Math.floor(total / 10_000) * r.earnPer100

/** How much of `due` the points pay, and how many points that takes. */
export const pointsSpend = (balance: number, due: number, r: PointsRule) => {
  const amount = Math.min(balance * r.pointValue, due)
  return { amount, points: Math.ceil(amount / r.pointValue) }
}
