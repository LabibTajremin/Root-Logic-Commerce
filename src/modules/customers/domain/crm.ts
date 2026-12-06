import { z } from 'zod'

// F7 CRM and F5 follow-ups.

/** "vip, wholesale" → ['vip', 'wholesale']: trimmed, lower case, no repeats, at most 10. */
export const parseTags = (raw: string) =>
  [
    ...new Set(
      raw
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
    ),
  ]
    .slice(0, 10)
    .map((t) => t.slice(0, 30))

export const noteInput = z.object({ text: z.string().trim().min(2).max(1000) })

export const followUpInput = z
  .object({
    dueOn: z.iso.date(),
    note: z.string().trim().min(2).max(300),
    customerId: z.uuid().nullable().default(null),
    orderId: z.uuid().nullable().default(null),
  })
  .refine((f) => f.customerId || f.orderId, 'a follow-up belongs to a customer or an order')
export type FollowUpInput = z.input<typeof followUpInput>

/** Share of finished parcels that came back (null until something finished). */
export const returnRate = (delivered: number, returned: number) =>
  delivered + returned === 0 ? null : Math.round((returned / (delivered + returned)) * 100)

/** For the owner's tables: "40%", or a dash when there is nothing to show yet. */
export const percentOrDash = (n: number | null) => (n === null ? '—' : `${n}%`)
export const dayOrDash = (d: Date | null) => (d === null ? '—' : d.toISOString().slice(0, 10))
