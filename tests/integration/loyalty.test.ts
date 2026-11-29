import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { shopRules } from '@/modules/orders'
import { createLoyalty, pointsSchema, type PointsRule } from '@/modules/loyalty'
import { createLoyaltyRepo } from '@/infrastructure/db/repositories/loyalty-repo'
import { orders as ordersTable, products } from '@/infrastructure/db/schema'
import { createContainer } from '@/server/container'
import { createTestDb } from '../fixtures/db'
import { seedStore, testConfig } from '../fixtures/store'

const DAY = 86_400_000
const rules = { ...shopRules, zones: [{ id: 'dhaka', label: 'Inside Dhaka', charge: 6000 }] }

const setup = async () => {
  const db = await createTestDb()
  const c = createContainer({
    config: testConfig(),
    db,
    onEventError: (e) => {
      throw e
    },
  })
  const store = await seedStore(db)
  const [tea] = await db
    .insert(products)
    .values({ storeId: store, name: 'Tea', slug: 'tea', price: 30000, stock: 99, status: 'active' })
    .returning()
  const place = (phone = '01711000001') =>
    c.orders.placeOrder(
      store,
      {
        name: 'Asha',
        phone,
        address: 'House 1',
        area: 'Mirpur',
        district: 'Dhaka',
        zoneId: 'dhaka',
        items: [{ productId: tea!.id, quantity: 1 }],
      },
      rules,
    )
  return { db, c, store, place }
}

describe('gift cards and reward points (C8, C9)', () => {
  it('issues, checks, spends partly and fully; points earn, spend, lapse and reverse', async () => {
    const { db, store, place } = await setup()
    let now = new Date('2026-11-20T10:00:00Z')
    let r: PointsRule = pointsSchema.parse({
      on: true,
      earnPer100: 10,
      pointValue: 100,
      expiryDays: 30,
    })
    let on = true
    const credits: string[] = []
    const totals = new Map<string, number>()
    let n = 0
    const l = createLoyalty({
      repo: createLoyaltyRepo(db),
      credit: async (_, orderId, amount, ref) =>
        void credits.push(`${totals.get(orderId)}:${amount}:${ref}`),
      order: async (_, id) => {
        const [o] = await db.select().from(ordersTable).where(eq(ordersTable.id, id))
        return o ? { phone: o.shipPhone, total: o.total } : null
      },
      rule: async () => r,
      isOn: async () => on,
      code: () => `CODE${String(++n).padStart(8, '0')}`,
      now: () => now,
    })
    await expect(l.issue(store, { amount: 50 })).rejects.toThrow()
    expect(await l.issue(store, { amount: 50000, note: 'Eid gift' })).toBe('CODE-0000-0001')
    await l.issue(store, { amount: 10000, expiresOn: '2026-11-19' })
    expect((await l.cards(store)).map((c) => [c.code, c.balance])).toEqual(
      expect.arrayContaining([
        ['CODE-0000-0001', 50000],
        ['CODE-0000-0002', 10000],
      ]),
    )
    expect(await l.checkCard(store, 'code-0000-0001')).toBe(50000)
    expect(await l.checkCard(store, 'CODE00000002')).toBeNull()
    expect(await l.checkCard(store, 'nope')).toBeNull()

    const a = await place()
    totals.set(a.id, 36000)
    expect(
      await l.apply(
        store,
        { id: a.id, phone: a.phone, due: 36000 },
        { giftCode: 'CODE-0000-0001', points: false },
      ),
    ).toBe(36000)
    const b = await place()
    totals.set(b.id, 36000)
    // 14000 left on the card; the rest is still due.
    expect(
      await l.apply(
        store,
        { id: b.id, phone: b.phone, due: 36000 },
        { giftCode: 'CODE00000001', points: true },
      ),
    ).toBe(14000)
    expect(
      await l.apply(
        store,
        { id: b.id, phone: b.phone, due: 22000 },
        { giftCode: 'CODE00000001', points: false },
      ),
    ).toBe(0)
    expect(await l.checkCard(store, 'CODE00000001')).toBeNull()
    expect(
      await l.apply(
        store,
        { id: b.id, phone: b.phone, due: 1 },
        { giftCode: 'gone', points: false },
      ),
    ).toBe(0)
    expect(
      await l.apply(store, { id: b.id, phone: b.phone, due: 1 }, { giftCode: ' ', points: false }),
    ).toBe(0)
    expect(credits).toEqual(['36000:36000:GIFT-0001', '36000:14000:GIFT-0001'])
    const card = (await l.cards(store)).find((c) => c.code === 'CODE-0000-0001')!
    expect((await l.ledger(store, card.id)).map((e) => [e.amount, e.orderNo])).toEqual(
      expect.arrayContaining([
        [50000, null],
        [-36000, a.orderNo],
        [-14000, b.orderNo],
      ]),
    )

    // Points: 36000 → 3 × 10 = 30 points on delivery, once.
    await l.onDelivered(store, a.id)
    await l.onDelivered(store, a.id)
    expect(await l.points(store, a.phone)).toEqual({ balance: 30, worth: 3000 })
    const c = await place()
    expect(
      await l.apply(store, { id: c.id, phone: c.phone, due: 1000 }, { giftCode: '', points: true }),
    ).toBe(1000)
    expect(await l.points(store, a.phone)).toEqual({ balance: 20, worth: 2000 })
    await l.onReturned(store, a.id)
    await l.onReturned(store, c.id)
    expect(await l.points(store, a.phone)).toEqual({ balance: 0, worth: 0 })
    // Earned again on another order, then lapsed after 30 days.
    await l.onDelivered(store, b.id)
    expect((await l.points(store, a.phone))!.balance).toBe(30)
    now = new Date(now.getTime() + 31 * DAY)
    expect((await l.points(store, a.phone))!.balance).toBe(0)
    // Nothing left to take back.
    await l.onReturned(store, b.id)
    expect(
      await l.apply(store, { id: c.id, phone: c.phone, due: 500 }, { giftCode: '', points: true }),
    ).toBe(0)

    // Never-lapsing points, small orders that earn nothing, unknown orders, points off.
    r = { ...r, expiryDays: 0, earnPer100: 0 }
    await l.onDelivered(store, c.id)
    r = { ...r, earnPer100: 10 }
    await l.onDelivered(store, '00000000-0000-0000-0000-000000000000')
    await l.onDelivered(store, c.id)
    expect((await l.points(store, a.phone))!.balance).toBe(30)
    // A spend from points that never lapse never lapses either.
    expect(
      await l.apply(store, { id: b.id, phone: b.phone, due: 1000 }, { giftCode: '', points: true }),
    ).toBe(1000)
    expect((await l.points(store, a.phone))!.balance).toBe(20)
    now = new Date(now.getTime() + 3000 * DAY)
    expect((await l.points(store, a.phone))!.balance).toBe(20)
    r = { ...r, on: false }
    expect(await l.points(store, a.phone)).toBeNull()
    await l.onDelivered(store, b.id)
    expect(
      await l.apply(store, { id: c.id, phone: c.phone, due: 500 }, { giftCode: '', points: true }),
    ).toBe(0)
    on = false
    expect(await l.checkCard(store, 'CODE00000002')).toBeNull()
    expect(
      await l.apply(
        store,
        { id: c.id, phone: c.phone, due: 500 },
        { giftCode: 'CODE00000002', points: false },
      ),
    ).toBe(0)
  })

  it('is wired in the container: credits the order, earns on delivery, reverses on return', async () => {
    const { c, store, place } = await setup()
    for (const f of ['giftCards', 'rewardPoints'] as const) {
      await c.plans.grant(store, f)
      await c.features.setEnabled(store, f, true)
    }
    const { business, version } = await c.settings.get(store, { storeName: 'Shop' })
    await c.settings.saveBusiness(
      store,
      { ...business, points: pointsSchema.parse({ on: true }) },
      version,
    )
    const code = await c.loyalty.issue(store, { amount: 10000 })
    const o = await place()
    expect(
      await c.loyalty.apply(
        store,
        { id: o.id, phone: o.phone, due: 36000 },
        { giftCode: code, points: false },
      ),
    ).toBe(10000)
    expect(await c.orders.getOrder(store, o.id)).toMatchObject({
      paidAmount: 10000,
      paymentStatus: 'unpaid',
      paymentRef: `GIFT-${code.slice(-4)}`,
    })
    for (const s of ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'] as const)
      await c.orders.changeStatus(store, o.id, s, null)
    expect(await c.loyalty.points(store, o.phone)).toEqual({ balance: 3, worth: 300 })
    await c.orders.changeStatus(store, o.id, 'RETURNED', null)
    expect((await c.loyalty.points(store, o.phone))!.balance).toBe(0)
    await expect(c.loyalty.issue(store, { amount: 10000 })).resolves.toMatch(
      /^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/,
    )
  })
})
