import { toCsv } from '@/modules/reports'
import { adminContext } from '../../context'
import { reportQuery } from '../range'

/** G3: the report on screen as a spreadsheet (money in taka). */
export const GET = async (req: Request) => {
  const { allowed, reports, features, store } = await adminContext('settings.manage')
  if (!allowed || !(await features.isOn(store.id, 'reports')))
    return new Response(null, { status: 403 })
  const q = reportQuery(Object.fromEntries(new URL(req.url).searchParams), reports.clock())
  const table = await reports.table(store.id, q.kind, q.from, q.to, q.days)
  const rows = table.rows.map((r) =>
    r.map((c, i) => (table.money.includes(i) ? Number(c) / 100 : c)),
  )
  return new Response(toCsv(table.head, rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="report-${q.kind}-${q.from}-${q.to}.csv"`,
    },
  })
}
