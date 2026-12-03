import { timingSafeEqual } from 'node:crypto'
import { runtime } from '@/server/runtime'

const same = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

/** Sends due messages for every store trims old raw page views and drops checkout drafts past 30 days applies the order status rules (C21) asks couriers about quiet parcels (E2) and sends owners' daily summaries (G3) and queues campaigns, re-order reminders, review requests (H6–H8) and back-in-stock alerts (A14). Vercel Cron calls it with `Authorization: Bearer $CRON_SECRET`. */
export const GET = async (req: Request) => {
  const { config, container } = await runtime()
  const auth = req.headers.get('authorization') ?? ''
  if (!config.cronSecret || !same(auth, `Bearer ${config.cronSecret}`))
    return new Response(null, { status: 401 })
  const [result] = await Promise.all([
    container.messaging.processDue(100),
    container.insights.purge(),
    container.drafts.purge(),
    container.orders.runStatusRules(),
    container.courier.sync(),
    container.reports.sendDailySummaries(),
    container.marketing.sendDue(),
    container.alerts.sendDue(),
  ])
  return Response.json(result)
}
