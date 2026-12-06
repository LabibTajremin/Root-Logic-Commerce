import { z } from 'zod'

// G3 reports: sales, products, categories, customers, slow-moving stock, stock value.
export const reportKinds = [
  'sales',
  'products',
  'categories',
  'customers',
  'slow',
  'stock',
] as const
export type ReportKind = (typeof reportKinds)[number]

/** A date range typed by the owner, in Bangladesh time (UTC+6), both days included. */
export const bdRange = (from: string, to: string) => ({
  start: new Date(`${from}T00:00:00+06:00`),
  end: new Date(Date.parse(`${to}T00:00:00+06:00`) + 86_400_000),
})

/** A CSV cell: quoted when it holds a comma, quote or line break (RFC 4180). */
const cell = (v: string | number) => {
  const s = String(v)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}
export const toCsv = (head: string[], rows: (string | number)[][]) =>
  [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')

// G3 daily summary: where and when the owner gets it.
export const dailySummarySchema = z
  .object({
    on: z.boolean().default(false),
    time: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
      .default('21:00'),
    channel: z.enum(['email', 'whatsapp']).default('email'),
    to: z.string().trim().max(120).default(''),
  })
  .prefault({})
export type DailySummary = z.output<typeof dailySummarySchema>

/** The summary text, in the owner's words. */
export const summaryText = (
  shop: string,
  day: string,
  s: { placed: number; delivered: number; value: string; pending: number; lowStock: number },
) =>
  [
    `${shop} — ${day}`,
    `New orders: ${s.placed}`,
    `Delivered: ${s.delivered} (${s.value})`,
    `Waiting to confirm: ${s.pending}`,
    `Low on stock: ${s.lowStock} products`,
  ].join('\n')
