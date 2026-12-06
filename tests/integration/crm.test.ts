import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { parseTags } from '@/modules/customers'
import { shopRules } from '@/modules/orders'
import { orders as ordersTable, products } from '@/infrastructure/db/schema'
import { createContainer } from '@/server/container'
import { createTestDb } from '../fixtures/db'
import { seedStore, testConfig } from '../fixtures/store'

const rules = { ...shopRules, zones: [{ id: 'dhaka', label: 'Inside Dhaka', charge: 6000 }] }

describe('CRM and follow-ups (F7, F5)', () => {
  it('lists customers with orders, delivered value, returns and filters', async () => {
    const db = await createTestDb()
    const c = createContainer({ config: testConfig(), db, onEventError: () => {} })
    const [store, other] = [await seedStore(db), await seedStore(db, 'other')]
    const [tea] = await db
      .insert(products)
      .values({
        storeId: store,
        name: 'Tea',
        slug: 'tea',
        price: 50000,
        stock: 50,
        status: 'active',
      })
      .returning()
    const place = (name: string, phone: string) =>
      c.orders.placeOrder(
        store,
        {
          name,
          phone,
          address: 'House 1, Mirpur',
          area: 'Mirpur',
          district: 'Dhaka',
          zoneId: 'dhaka',
          items: [{ productId: tea!.id, quantity: 1 }],
        },
        rules,
      )
    const a1 = await place('Rahima', '01712345678')
    const a2 = await place('Rahima', '01712345678')
    const a3 = await place('Rahima', '01712345678')
    await place('Karim', '01812345678')
    const gone = await place('Salma', '01912345678')
    await db.update(ordersTable).set({ deletedAt: new Date() }).where(eq(ordersTable.id, gone.id))
    const setStatus = (id: string, status: 'DELIVERED' | 'RETURNED') =>
      db.update(ordersTable).set({ status }).where(eq(ordersTable.id, id))
    await setStatus(a1.id, 'DELIVERED')
    await setStatus(a2.id, 'RETURNED')
    // A trashed order is not part of anyone's history.
    await db.update(ordersTable).set({ deletedAt: new Date() }).where(eq(ordersTable.id, a3.id))
    const list = await c.crm.list(store)
    expect(list.map((x) => x.name).sort()).toEqual(['Karim', 'Rahima', 'Salma'])
    // Only a trashed order: a customer with no history yet.
    expect(list.find((x) => x.name === 'Salma')).toMatchObject({ orders: 0, lastOrderAt: null })
    expect(c.crm.today()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    const rahima = list.find((x) => x.name === 'Rahima')!
    expect(rahima).toMatchObject({
      orders: 2,
      delivered: 1,
      returned: 1,
      ltv: 56000,
      returnRate: 50,
    })
    expect(rahima.lastOrderAt).toBeInstanceOf(Date)
    expect(list.find((x) => x.name === 'Karim')).toMatchObject({ returnRate: null, ltv: 0 })
    expect(await c.crm.list(other)).toEqual([])

    await c.crm.setTags(store, rahima.id, ' VIP, wholesale,vip, ')
    expect((await c.crm.get(store, rahima.id)).tags).toEqual(['vip', 'wholesale'])
    expect((await c.crm.list(store, { tag: 'vip' })).map((x) => x.name)).toEqual(['Rahima'])
    expect((await c.crm.list(store, { q: '0181' })).map((x) => x.name)).toEqual(['Karim'])
    expect((await c.crm.list(store, { q: 'rahi' })).map((x) => x.name)).toEqual(['Rahima'])
    await expect(c.crm.get(other, rahima.id)).rejects.toThrow('customer.not_found')
    await expect(c.crm.setTags(other, rahima.id, 'x')).rejects.toThrow('customer.not_found')

    await c.crm.addNote(store, rahima.id, { text: 'Prefers evening delivery' }, null)
    expect((await c.crm.notes(store, rahima.id)).map((n) => n.text)).toEqual([
      'Prefers evening delivery',
    ])
    await expect(c.crm.addNote(store, rahima.id, { text: 'x' }, null)).rejects.toThrow()
  })

  it('keeps follow-ups on customers or orders, with the due count', async () => {
    const db = await createTestDb()
    const now = () => new Date('2026-11-28T06:00:00Z')
    const c = createContainer({ config: testConfig(), db, onEventError: () => {} })
    const store = await seedStore(db)
    const [tea] = await db
      .insert(products)
      .values({
        storeId: store,
        name: 'Tea',
        slug: 'tea',
        price: 50000,
        stock: 5,
        status: 'active',
      })
      .returning()
    const o = await c.orders.placeOrder(
      store,
      {
        name: 'Rahima',
        phone: '01712345678',
        address: 'House 1, Mirpur',
        area: 'Mirpur',
        district: 'Dhaka',
        zoneId: 'dhaka',
        items: [{ productId: tea!.id, quantity: 1 }],
      },
      rules,
    )
    const [customer] = await c.crm.list(store)
    const { createCrm } = await import('@/modules/customers')
    const { createCrmRepo } = await import('@/infrastructure/db/repositories/crm-repo')
    const crm = createCrm({ repo: createCrmRepo(db), now })
    expect(crm.today()).toBe('2026-11-28')
    await crm.addFollowUp(
      store,
      { dueOn: '2026-11-27', note: 'Call about size', customerId: customer!.id },
      null,
    )
    await crm.addFollowUp(
      store,
      { dueOn: '2026-12-02', note: 'Check delivery', orderId: o.id },
      null,
    )
    await expect(
      crm.addFollowUp(store, { dueOn: '2026-12-02', note: 'Nobody' }, null),
    ).rejects.toThrow()
    expect(await crm.due(store)).toBe(1)
    const open = await crm.followUps(store, { open: true })
    expect(open.map((f) => [f.note, f.customer?.name ?? null, f.order?.no ?? null])).toEqual([
      ['Call about size', 'Rahima', null],
      ['Check delivery', null, o.orderNo],
    ])
    expect((await crm.followUps(store, { open: true, orderId: o.id })).map((f) => f.note)).toEqual([
      'Check delivery',
    ])
    expect(
      (await crm.followUps(store, { open: true, customerId: customer!.id })).map((f) => f.note),
    ).toEqual(['Call about size'])
    await crm.setDone(store, open[0]!.id, true)
    expect(await crm.due(store)).toBe(0)
    expect((await crm.followUps(store, { open: false })).map((f) => f.note)).toEqual([
      'Call about size',
    ])
    expect(parseTags(Array.from({ length: 12 }, (_, i) => `t${i}`).join(','))).toHaveLength(10)
  })
})
