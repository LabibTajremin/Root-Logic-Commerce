import { z } from 'zod'

/** G5: how a counter sale was paid. */
export const posMethods = ['cash', 'bkash', 'nagad', 'rocket', 'card', 'bank'] as const
export type PosMethod = (typeof posMethods)[number]

export const posSaleInput = z.object({
  items: z
    .array(
      z.object({
        productId: z.uuid(),
        variantId: z.uuid().nullable().default(null),
        quantity: z.number().int().min(1).max(1000),
      }),
    )
    .min(1)
    .max(100),
  discount: z.number().int().min(0).default(0),
  method: z.enum(posMethods),
  // Optional: a walk-in buyer need not give one.
  phone: z.string().trim().default(''),
  name: z.string().trim().max(120).default(''),
  shiftId: z.uuid(),
})
export type PosSaleInput = z.input<typeof posSaleInput>
