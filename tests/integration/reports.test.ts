import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { createReports } from '@/modules/reports'
import { shopRules } from '@/modules/orders'
import { createReportsRepo } from '@/infrastructure/db/repositories/reports-repo'
import { categories, orders as ordersTable, products } from '@/infrastructure/db/schema'
import { createContainer } from '@/server/container'
import { createTestDb } from '../fixtures/db'
import { seedStore, testConfig } from '../fixtures/store'

const rules = { ...shopRules, zones: [{ id: 'dhaka', label: 'Inside Dhaka', charge: 6000 }] }

const setup = async () => {
  const db = await createTestDb()
  const c = createContainer({ config: testConfig(), db, onEventError: () => {} })
  const store = await seedStore(db)
  const [tea] = await db
    .insert(categories)
    .values({ storeId: store, name: 'Tea', slug: 'tea' })
    .returning()
  const [green, black, idle] = await db
    .insert(products)
    .values(
      [
        { name: 'Green Tea', categoryId: tea!.id, price: 30000, costPrice: 10000, stock: 10 },
        { name: 'Black Tea', categoryId: null, price: 20000, costPrice: 8000, stock: 2 },
        { name: 'Idle Mug', categoryId: null, price: 50000, costPrice: 20000, stock: 4 },
      ].map((p, i) => ({ ...p, storeId: store, slug: `p${i}`, status: 'active' as const })),
    )
    .returning()
  const place = (productId: string, quantity: number, phone = '01712345678') =>
    c.orders.placeOrder(
      store,
      {
        name: 'Rahima',
        phone,
        address: 'House 1, Mirpur',
        area: 'Mirpur',
        district: 'Dhaka',
        zoneId: 'dhaka',
        items: [{ productId, quantity }],
      },
      rules,
    )
  const o1 = await place(green!.id, 2)
  const o2 = await place(black!.id, 1, '01812345678')
  const lost = await place(green!.id, 5)
  await db.update(ordersTable).set({ status: 'DELIVERED' }).where(eq(ordersTable.id, o1.id))
  await db.update(ordersTable).set({ status: 'CANCELLED' }).where(eq(ordersTable.id, lost.id))
  return { db, c, store, green: green!, black: black!, idle: idle!, o2 }
}

const today = () => new Date(Date.now() + 6 * 3_600_000).toISOString().slice(0, 10)

describe('reports (G3)', () => {
  it('reports sales, products, categories, customers, slow stock and stock value', async () => {
    const { c, store } = await setup()
    const day = today()
    const t = (k: Parameters<typeof c.reports.table>[1]) => c.reports.table(store, k, day, day)
    expect(await t('sales')).toEqual({
      head: ['day', 'orders', 'delivered', 'value'],
      rows: [[day, 2, 1, 66000 + 26000]],
      money: [3],
    })
    // A cancelled order is not a sale.
    expect((await t('products')).rows).toEqual([
      ['Green Tea', 2, 60000],
      ['Black Tea', 1, 20000],
    ])
    expect((await t('categories')).rows).toEqual([
      ['Tea', 2, 60000],
      ['—', 1, 20000],
    ])
    expect((await t('customers')).rows).toEqual([
      ['Rahima', '01712345678', 1, 66000],
      ['Rahima', '01812345678', 1, 26000],
    ])
    expect((await t('slow')).rows).toEqual([['Idle Mug', 4, '—']])
    expect((await t('stock')).rows).toEqual([
      ['Black Tea', 2, 8000, 16000],
      ['Green Tea', 10, 10000, 100000],
      ['Idle Mug', 4, 20000, 80000],
    ])
    // Forty days on, with a 30-day window: what sold today is slow too, never-sold first.
    const second = await setup()
    const later = createReports({
      repo: createReportsRepo(second.db),
      send: async () => {},
      shop: async () => ({
        name: 'x',
        money: String,
        summary: { on: false, time: '21:00', channel: 'email', to: '' },
      }),
      lowStock: async () => 0,
      now: () => new Date(Date.now() + 40 * 86_400_000),
    })
    expect((await later.table(second.store, 'slow', day, day, 30)).rows.map((r) => r[0])).toEqual([
      'Idle Mug',
      'Green Tea',
      'Black Tea',
    ])
    expect((await later.table(second.store, 'slow', day, day, 30)).rows[1]![2]).toBe(day)
    expect(c.reports.clock()).toBeInstanceOf(Date)
  })

  it('sends each store its daily summary once, at its time, only when set up', async () => {
    const { db, store } = await setup()
    const sent: [string, string, string][] = []
    const settings = new Map([
      [store, { on: true, time: '09:00', channel: 'whatsapp' as const, to: '01712345678' }],
    ])
    const make = (iso: string) =>
      createReports({
        repo: createReportsRepo(db),
        send: async (_s, channel, to, text) => void sent.push([channel, to, text]),
        shop: async (id) => ({
          name: 'Tea House',
          money: (n) => `৳${n / 100}`,
          summary: settings.get(id) ?? { on: false, time: '21:00', channel: 'email', to: '' },
        }),
        lowStock: async () => 1,
        now: () => new Date(iso),
      })
    const day = today()
    // 08:59 in Dhaka: not yet.
    expect(await make(`${day}T02:59:00Z`).sendDailySummaries()).toBe(0)
    expect(await make(`${day}T03:01:00Z`).sendDailySummaries()).toBe(1)
    expect(await make(`${day}T05:00:00Z`).sendDailySummaries()).toBe(0)
    expect(sent).toHaveLength(1)
    expect(sent[0]![0]).toBe('whatsapp')
    expect(sent[0]![2]).toContain('New orders: 3')
    expect(sent[0]![2]).toContain('Delivered: 1 (৳660)')
    expect(sent[0]![2]).toContain('Low on stock: 1 products')
    settings.set(store, { ...settings.get(store)!, to: '' })
    expect(await make(`${day}T23:00:00Z`).sendDailySummaries()).toBe(0)
  })
})

describe('daily summary wiring (G3)', () => {
  it('reads the shop’s summary settings and its low stock', async () => {
    const { c, store } = await setup()
    const { business, version } = await c.settings.get(store, { storeName: 'Shop' })
    await c.settings.saveBusiness(
      store,
      {
        ...business,
        dailySummary: { on: true, time: '00:00', channel: 'email', to: 'owner@example.com' },
      },
      version,
    )
    expect(await c.reports.sendDailySummaries()).toBe(1)
    expect(await c.reports.sendDailySummaries()).toBe(0)
  })
})
