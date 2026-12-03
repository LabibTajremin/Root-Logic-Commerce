import { bdRange, summaryText, type DailySummary, type ReportKind } from '../domain/reports'

type Range = { start: Date; end: Date }
export type ReportsRepo = {
  sales(
    storeId: string,
    r: Range,
  ): Promise<{ day: string; orders: number; delivered: number; value: number }[]>
  products(storeId: string, r: Range): Promise<{ name: string; units: number; value: number }[]>
  categories(storeId: string, r: Range): Promise<{ name: string; units: number; value: number }[]>
  customers(
    storeId: string,
    r: Range,
  ): Promise<{ name: string; phone: string; orders: number; value: number }[]>
  /** Active products with no sale since `since` (oldest last sale first). */
  slow(
    storeId: string,
    since: Date,
  ): Promise<{ name: string; stock: number; lastSold: Date | null }[]>
  stock(storeId: string): Promise<{ name: string; stock: number; cost: number }[]>
  day(
    storeId: string,
    r: Range,
  ): Promise<{ placed: number; delivered: number; value: number; pending: number }>
  /** Records today's summary for the store; false when it was already sent. */
  markSent(storeId: string, day: string): Promise<boolean>
  /** Every active store (the cron's round). */
  storeIds(): Promise<string[]>
}

/** A table as the page and the CSV show it; money columns hold minor units. */
export type ReportTable = { head: string[]; rows: (string | number)[][]; money: number[] }

const bdNow = (now: Date) => new Date(now.getTime() + 6 * 3_600_000).toISOString()

/** G3 reports and the owner's daily summary. */
export const createReports = ({
  repo,
  send,
  shop,
  lowStock,
  now = () => new Date(),
}: {
  repo: ReportsRepo
  send: (storeId: string, channel: 'email' | 'whatsapp', to: string, text: string) => Promise<void>
  shop: (
    storeId: string,
  ) => Promise<{ name: string; money: (minor: number) => string; summary: DailySummary }>
  lowStock: (storeId: string) => Promise<number>
  now?: () => Date
}) => ({
  /** Now, for pages that pick a default range (they must not read the clock while rendering). */
  clock: () => now(),
  async table(
    storeId: string,
    kind: ReportKind,
    from: string,
    to: string,
    days = 30,
  ): Promise<ReportTable> {
    const r = bdRange(from, to)
    switch (kind) {
      case 'sales':
        return {
          head: ['day', 'orders', 'delivered', 'value'],
          rows: (await repo.sales(storeId, r)).map((x) => [x.day, x.orders, x.delivered, x.value]),
          money: [3],
        }
      case 'products':
      case 'categories':
        return {
          head: [kind === 'products' ? 'product' : 'category', 'units', 'value'],
          rows: (await repo[kind](storeId, r)).map((x) => [x.name, x.units, x.value]),
          money: [2],
        }
      case 'customers':
        return {
          head: ['customer', 'phone', 'orders', 'value'],
          rows: (await repo.customers(storeId, r)).map((x) => [x.name, x.phone, x.orders, x.value]),
          money: [3],
        }
      case 'slow': {
        const since = new Date(now().getTime() - days * 86_400_000)
        return {
          head: ['product', 'stock', 'lastSold'],
          rows: (await repo.slow(storeId, since)).map((x) => [
            x.name,
            x.stock,
            x.lastSold ? bdNow(x.lastSold).slice(0, 10) : '—',
          ]),
          money: [],
        }
      }
      case 'stock': {
        const list = await repo.stock(storeId)
        return {
          head: ['product', 'stock', 'cost', 'value'],
          rows: list.map((x) => [x.name, x.stock, x.cost, x.stock * x.cost]),
          money: [2, 3],
        }
      }
    }
  },

  /**
   * Cron: each store whose summary is on and whose time has come today (Bangladesh time)
   * gets it once — the day's record is taken before sending.
   */
  async sendDailySummaries() {
    const iso = bdNow(now())
    const [day, time] = [iso.slice(0, 10), iso.slice(11, 16)]
    let sent = 0
    for (const storeId of await repo.storeIds()) {
      const s = await shop(storeId)
      if (!s.summary.on || !s.summary.to || time < s.summary.time) continue
      if (!(await repo.markSent(storeId, day))) continue
      const [d, low] = await Promise.all([repo.day(storeId, bdRange(day, day)), lowStock(storeId)])
      await send(
        storeId,
        s.summary.channel,
        s.summary.to,
        summaryText(s.name, day, { ...d, value: s.money(d.value), lowStock: low }),
      )
      sent++
    }
    return sent
  },
})

export type Reports = ReturnType<typeof createReports>
