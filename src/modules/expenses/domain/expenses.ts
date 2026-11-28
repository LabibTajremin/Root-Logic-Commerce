import { z } from 'zod'

// G1: what the shop spends besides the goods themselves.
export const expenseCategories = ['ads', 'packaging', 'salary', 'rent', 'other'] as const
export type ExpenseCategory = (typeof expenseCategories)[number]

export const expenseInput = z.object({
  category: z.enum(expenseCategories),
  /** Minor units (poisha). */
  amount: z.number().int().positive().max(1_000_000_000),
  spentOn: z.iso.date(),
  note: z.string().trim().max(200).default(''),
  /** Repeats on the same day every month from `spentOn` (salary, rent). */
  recurring: z.boolean().default(false),
  receiptId: z.uuid().nullable().default(null),
})
export type ExpenseInput = z.input<typeof expenseInput>

const ymd = (y: number, m: number, d: number) =>
  new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10)

/**
 * How many times a monthly expense starting on `start` falls between `from` and `to`
 * (inclusive dates). A day past the month's end counts on its last day (31 → 30 Nov).
 */
export const monthlyOccurrences = (start: string, from: string, to: string) => {
  const [y, m, d] = start.split('-').map(Number) as [number, number, number]
  let n = 0
  for (let i = 0; ; i++) {
    const last = new Date(Date.UTC(y, m - 1 + i + 1, 0)).getUTCDate()
    const day = ymd(y, m - 1 + i, Math.min(d, last))
    if (day > to) return n
    if (day >= from) n++
  }
}
