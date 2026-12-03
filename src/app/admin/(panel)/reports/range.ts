import { reportKinds, type ReportKind } from '@/modules/reports'

/** The report and range asked for in the URL; the last 30 days (Bangladesh time) by default. */
export const reportQuery = (
  p: { type?: string; from?: string; to?: string; days?: string },
  now: Date,
) => {
  const day = (d: Date) => new Date(d.getTime() + 6 * 3_600_000).toISOString().slice(0, 10)
  const date = /^\d{4}-\d{2}-\d{2}$/
  return {
    kind: (reportKinds.find((k) => k === p.type) ?? 'sales') as ReportKind,
    from: date.test(p.from ?? '') ? p.from! : day(new Date(now.getTime() - 29 * 86_400_000)),
    to: date.test(p.to ?? '') ? p.to! : day(now),
    days: Math.min(365, Math.max(1, Number(p.days) || 30)),
  }
}
