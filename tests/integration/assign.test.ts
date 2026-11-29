import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { autoAssignSchema, createAssign, type AutoAssign } from '@/modules/assign'
import { shopRules } from '@/modules/orders'
import { createAssignRepo } from '@/infrastructure/db/repositories/assign-repo'
import { orders as ordersTable, products, users } from '@/infrastructure/db/schema'
import { createContainer } from '@/server/container'
import { createTestDb } from '../fixtures/db'
import { seedStore, testConfig } from '../fixtures/store'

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
  await db.insert(users).values(
    ['Asha', 'Bilal', 'Chandni'].map((name, i) => ({
      id: `u${i}`,
      name,
      email: `${name.toLowerCase()}@shop.test`,
      role: 'STAFF' as const,
      storeId: store,
    })),
  )
  const [tea] = await db
    .insert(products)
    .values({ storeId: store, name: 'Tea', slug: 'tea', price: 30000, stock: 99, status: 'active' })
    .returning()
  const place = (phone: string) =>
    c.orders.placeOrder(
      store,
      {
        name: 'Rahima',
        phone,
        address: 'House 1, Mirpur',
        area: 'Mirpur',
        district: 'Dhaka',
        zoneId: 'dhaka',
        items: [{ productId: tea!.id, quantity: 1 }],
      },
      rules,
    )
  return { db, c, store, place }
}

describe('auto-assign (F6)', () => {
  it('assigns by fewest today, keeps returning customers, skips paid orders and off rules', async () => {
    const { db, store, place } = await setup()
    let r: AutoAssign = autoAssignSchema.parse({ orders: true, drafts: true, staff: ['u0', 'u1'] })
    let on = true
    const a = createAssign({
      repo: createAssignRepo(db),
      rule: async () => r,
      isOn: async () => on,
    })
    const [o1, o2, o3, o4] = [
      await place('01711111111'),
      await place('01722222222'),
      await place('01711111111'),
      await place('01733333333'),
    ]
    expect(await a.onOrder(store, { id: o1.id, phone: '01711111111', paid: false })).toBe('u0')
    expect(await a.onOrder(store, { id: o2.id, phone: '01722222222', paid: false })).toBe('u1')
    // Same customer: back to Asha, even though she now has as many as Bilal.
    expect(await a.onOrder(store, { id: o3.id, phone: '01711111111', paid: false })).toBe('u0')
    expect(await a.onOrder(store, { id: o3.id, phone: '01711111111', paid: false })).toBeNull()
    expect(await a.onOrder(store, { id: o4.id, phone: '01733333333', paid: true })).toBeNull()
    expect(Object.fromEntries(await a.todaySoFar(store))).toEqual({ u0: 2, u1: 1 })
    expect(await a.onDraft(store, '01744444444')).toBe('u1')
    expect(await a.current(store, 'draft', '01744444444')).toBe('u1')
    // Everyone ticked is away: nobody gets it.
    r = { ...r, away: ['u0', 'u1'] }
    expect(await a.onDraft(store, '01766666666')).toBeNull()
    r = { ...r, away: [], drafts: false }
    expect(await a.onDraft(store, '01755555555')).toBeNull()
    on = false
    expect(await a.onOrder(store, { id: o4.id, phone: '01733333333', paid: false })).toBeNull()
    await a.set(store, 'order', o4.id, '01733333333', 'u2')
    expect(Object.fromEntries(await a.assignees(store, [o1.id, o4.id, o2.id]))).toEqual({
      [o1.id]: 'u0',
      [o2.id]: 'u1',
      [o4.id]: 'u2',
    })
    expect(await a.assignees(store, [])).toEqual(new Map())

    await db.update(ordersTable).set({ status: 'DELIVERED' }).where(eq(ordersTable.id, o1.id))
    await db.update(ordersTable).set({ status: 'CANCELLED' }).where(eq(ordersTable.id, o3.id))
    await db.update(ordersTable).set({ status: 'RETURNED' }).where(eq(ordersTable.id, o2.id))
    const day = a.today()
    const { bdRange } = await import('@/modules/reports')
    const rep = await a.report(store, bdRange(day, day))
    expect(rep.find((x) => x.userId === 'u0')).toMatchObject({
      orders: 2,
      open: 0,
      confirmed: 1,
      shipped: 1,
      delivered: 1,
      cancelled: 1,
      deliveredValue: 36000,
      confirmRate: 50,
      deliverySuccess: 100,
    })
    expect(rep.find((x) => x.userId === 'u1')).toMatchObject({ returned: 1, deliverySuccess: 0 })
    expect(rep.find((x) => x.userId === 'u2')).toMatchObject({
      open: 1,
      confirmRate: 0,
      deliverySuccess: null,
    })
  })

  it('runs on new orders and saved drafts once the module and rule are on', async () => {
    const { c, store, place } = await setup()
    const { business, version } = await c.settings.get(store, { storeName: 'Shop' })
    await c.settings.saveBusiness(
      store,
      {
        ...business,
        autoAssign: { orders: true, drafts: true, staff: ['u2'], away: [], sticky: true },
      },
      version,
    )
    await c.plans.grant(store, 'autoAssign')
    await c.features.setEnabled(store, 'autoAssign', true)
    const o = await place('01799999999')
    expect(await c.assign.current(store, 'order', o.id)).toBe('u2')
    expect(await c.drafts.save(store, 'ip', { phone: '01788888888', name: 'Karim' })).toBe(true)
    expect(await c.assign.current(store, 'draft', '01788888888')).toBe('u2')
    expect(await c.drafts.save(store, 'ip', { phone: 'bad' })).toBe(false)
    expect((await c.access.names(store)).map((p) => p.name).sort()).toEqual([
      'Asha',
      'Bilal',
      'Chandni',
    ])
  })
})
