import { normalizeBdPhone } from '@/modules/customers'
import { DomainError } from '@/modules/shared'

export type DueAlert = {
  id: string
  storeId: string
  phone: string
  product: string
  slug: string
}
export type AlertsRepo = {
  /** Once per phone and product while waiting; false when already waiting. */
  add(storeId: string, productId: string, phone: string): Promise<boolean>
  /** Waiting alerts whose product is on sale and in stock again. */
  due(): Promise<DueAlert[]>
  markSent(id: string): Promise<void>
  /** Products with people waiting, most first. */
  waiting(
    storeId: string,
  ): Promise<{ productId: string; name: string; waiting: number; sent: number }[]>
}

/** A14: "Tell me when it is back" — one SMS when a sold-out product is in stock again. */
export const createStockAlerts = ({
  repo,
  enqueue,
  shop,
  isOn,
}: {
  repo: AlertsRepo
  enqueue: (
    storeId: string,
    m: { channel: 'sms'; recipient: string; body: string; dedupeKey: string },
  ) => Promise<void>
  shop: (storeId: string) => Promise<{ name: string; origin: string }>
  isOn: (storeId: string) => Promise<boolean>
}) => ({
  async subscribe(storeId: string, productId: string, typed: string) {
    const phone = normalizeBdPhone(typed)
    if (!phone) throw new DomainError('alert.phone')
    if (!(await isOn(storeId))) throw new DomainError('alert.off')
    await repo.add(storeId, productId, phone)
  },
  waiting: (storeId: string) => repo.waiting(storeId),
  /** Cron: alerts whose product is back go to the outbox, once. */
  async sendDue() {
    let sent = 0
    for (const a of await repo.due()) {
      if (!(await isOn(a.storeId))) continue
      // A parallel run sends nothing twice: the outbox dedupe key below is per alert.
      await repo.markSent(a.id)
      const s = await shop(a.storeId)
      await enqueue(a.storeId, {
        channel: 'sms',
        recipient: a.phone,
        body: `${a.product} is back at ${s.name}: ${s.origin}/p/${a.slug}`,
        dedupeKey: `stock-alert:${a.id}`,
      })
      sent++
    }
    return sent
  },
})

export type StockAlerts = ReturnType<typeof createStockAlerts>
