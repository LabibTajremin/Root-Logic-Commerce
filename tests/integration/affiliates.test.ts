import { describe, expect, it } from 'vitest'
import { shopRules } from '@/modules/orders'
import { commissionOf, createAffiliates } from '@/modules/affiliates'
import { createAffiliatesRepo } from '@/infrastructure/db/repositories/affiliates-repo'
import { products } from '@/infrastructure/db/schema'
import { createContainer } from '@/server/container'
import { createTestDb } from '../fixtures/db'
import { seedStore, testConfig } from '../fixtures/store'

const rules = { ...shopRules, zones: [{ id: 'dhaka', label: 'Inside Dhaka', charge: 6000 }] }

describe('affiliates (H9)', () => {
  it('links, commission on delivery, void on cancel or return, payouts', async () => {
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
      .values({
        storeId: store,
        name: 'Tea',
        slug: 'tea',
        price: 30000,
        stock: 99,
        status: 'active',
      })
      .returning()
    const place = () =>
      c.orders.placeOrder(
        store,
        {
          name: 'Asha',
          phone: '01711000001',
          address: 'House 1',
          area: 'Mirpur',
          district: 'Dhaka',
          zoneId: 'dhaka',
          items: [{ productId: tea!.id, quantity: 1 }],
        },
        rules,
      )
    let on = true
    let n = 0
    const a = createAffiliates({
      repo: createAffiliatesRepo(db),
      isOn: async () => on,
      code: () => `REF${++n}AB`,
    })
    await expect(a.add(store, { name: ' ', commissionPct: 10 })).rejects.toThrow()
    await a.add(store, { name: 'Nadia', phone: '01800000000', commissionPct: 10 })
    await a.add(store, { name: 'Zed', commissionPct: 2.5 })
    const [o1, o2, o3, o4] = [await place(), await place(), await place(), await place()]
    await a.attribute(store, { id: o1.id, goods: 30000 }, 'ref1ab')
    await a.attribute(store, { id: o1.id, goods: 30000 }, 'REF1AB')
    await a.attribute(store, { id: o2.id, goods: 30000 }, 'REF1AB')
    await a.attribute(store, { id: o3.id, goods: 30000 }, 'REF1AB')
    await a.attribute(store, { id: o4.id, goods: 30000 }, 'NOPE')
    await a.attribute(store, { id: o4.id, goods: 30000 }, undefined)
    on = false
    await a.attribute(store, { id: o4.id, goods: 30000 }, 'REF2AB')
    on = true
    await a.onStatus(store, o1.id, 'delivered')
    await a.onStatus(store, o2.id, 'cancelled')
    await a.onStatus(store, o3.id, 'delivered')
    await a.onStatus(store, o3.id, 'returned')
    const [nadia, zed] = await a.list(store)
    expect(nadia).toMatchObject({
      name: 'Nadia',
      code: 'REF1AB',
      commissionPct: 10,
      orders: 1,
      pending: 0,
      approved: 3000,
      paid: 0,
    })
    expect(zed).toMatchObject({ name: 'Zed', orders: 0, approved: 0 })
    expect(await a.payOut(store, nadia!.id)).toBe(3000)
    await expect(a.payOut(store, nadia!.id)).rejects.toThrow('affiliate.nothing_owed')
    expect((await a.list(store))[0]).toMatchObject({ approved: 0, paid: 3000 })
    expect(commissionOf(33333, 2.5)).toBe(833)

    // Wired through the order events in the container.
    await c.plans.grant(store, 'affiliates')
    await c.features.setEnabled(store, 'affiliates', true)
    await c.affiliates.add(store, { name: 'Wired', commissionPct: 20 })
    const code = (await c.affiliates.list(store)).find((x) => x.name === 'Wired')!.code
    expect(code).toMatch(/^[A-Z2-9]{8}$/)
    const o5 = await place()
    await c.affiliates.attribute(store, { id: o5.id, goods: 30000 }, code)
    for (const s of ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'DELIVERED'] as const)
      await c.orders.changeStatus(store, o5.id, s, null)
    expect((await c.affiliates.list(store)).find((x) => x.name === 'Wired')).toMatchObject({
      approved: 6000,
    })
  })
})
