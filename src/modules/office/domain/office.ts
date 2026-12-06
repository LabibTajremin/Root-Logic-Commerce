import { z } from 'zod'

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)

/** F9: one worker's pay and hours. */
export const profileInput = z.object({
  userId: z.string().min(1),
  salary: z.number().int().min(0).max(100_000_000),
  shiftStart: hhmm.default('10:00'),
  shiftEnd: hhmm.default('19:00'),
  // Minutes late before it counts.
  graceMinutes: z.number().int().min(0).max(120).default(10),
  // Break minutes allowed a day; more is lost time.
  breakMinutes: z.number().int().min(0).max(240).default(60),
  // Orders to confirm a day (0 = none).
  dailyTarget: z.number().int().min(0).max(10_000).default(0),
})
export type Profile = z.infer<typeof profileInput>
export type ProfileInput = z.input<typeof profileInput>

export const requestKinds = ['leave', 'advance', 'other'] as const
export const requestInput = z
  .object({
    kind: z.enum(requestKinds),
    fromDay: day,
    toDay: day,
    amount: z.number().int().min(0).max(100_000_000).default(0),
    note: z.string().trim().max(300).default(''),
  })
  .refine((r) => r.toDay >= r.fromDay, { path: ['toDay'], message: 'ends before it starts' })
export type RequestInput = z.input<typeof requestInput>

export const toMinutes = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5))

/** A day's lost minutes: late past the grace, left early, and breaks over the allowance. */
export const lostTime = (
  p: Pick<Profile, 'shiftStart' | 'shiftEnd' | 'graceMinutes' | 'breakMinutes'>,
  d: { inMin: number; outMin: number | null; breakMin: number },
) => {
  const late =
    d.inMin - toMinutes(p.shiftStart) > p.graceMinutes ? d.inMin - toMinutes(p.shiftStart) : 0
  const early = d.outMin === null ? 0 : Math.max(0, toMinutes(p.shiftEnd) - d.outMin)
  const overBreak = Math.max(0, d.breakMin - p.breakMinutes)
  return { late, early, overBreak, lost: late + early + overBreak }
}

/** Working days in a month: every day but Friday (the weekly holiday in Bangladesh). */
export const workdaysIn = (month: string) => {
  const [y, m] = month.split('-').map(Number) as [number, number]
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate()
  let n = 0
  for (let d = 1; d <= days; d++) if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() !== 5) n++
  return n
}

/**
 * F9 payroll: salary less absent days, lost minutes (at the per-minute rate of the shift)
 * and advances; approved leave is paid.
 */
export const payslip = (
  p: Profile,
  month: string,
  days: { inMin: number; outMin: number | null; breakMin: number }[],
  leaveDays: number,
  advances: number,
) => {
  const workdays = workdaysIn(month)
  const daySalary = p.salary / workdays
  const shift = Math.max(1, toMinutes(p.shiftEnd) - toMinutes(p.shiftStart))
  const lost = days.reduce((n, d) => n + lostTime(p, d).lost, 0)
  const late = days.reduce((n, d) => n + lostTime(p, d).late, 0)
  const absent = Math.max(0, workdays - days.length - leaveDays)
  const deductions = Math.round(absent * daySalary + (lost * daySalary) / shift)
  return {
    workdays,
    present: days.length,
    leaveDays,
    absent,
    lateMinutes: late,
    lostMinutes: lost,
    deductions,
    advances,
    net: Math.max(0, p.salary - deductions - advances),
  }
}
