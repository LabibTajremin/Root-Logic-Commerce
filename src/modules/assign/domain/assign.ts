import { z } from 'zod'

// F6 auto-assign: which staff member follows up a new order or an incomplete one.
export const autoAssignSchema = z
  .object({
    orders: z.boolean().default(false),
    drafts: z.boolean().default(false),
    /** Ticked staff (user ids). */
    staff: z.array(z.string().min(1)).max(50).default([]),
    /** Ticked but away today: skipped. */
    away: z.array(z.string().min(1)).max(50).default([]),
    /** A returning customer goes to whoever had them last. */
    sticky: z.boolean().default(true),
  })
  .prefault({})
export type AutoAssign = z.output<typeof autoAssignSchema>

/** The one to assign: the customer's last one if still in, else whoever has fewest today. */
export const pickStaff = (rule: AutoAssign, today: Map<string, number>, last: string | null) => {
  const pool = rule.staff.filter((s) => !rule.away.includes(s))
  if (pool.length === 0) return null
  if (rule.sticky && last && pool.includes(last)) return last
  // Fewest today; ties go to the one ticked first, so the rotation is stable.
  return pool.reduce((best, s) => ((today.get(s) ?? 0) < (today.get(best) ?? 0) ? s : best))
}

/** Delivered share of what was shipped out, and confirmed share of all (null = nothing yet). */
export const rate = (part: number, whole: number) =>
  whole === 0 ? null : Math.round((part / whole) * 100)
