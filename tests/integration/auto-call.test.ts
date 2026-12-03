import { describe, expect, it } from 'vitest'
import { shopRules } from '@/modules/orders'
import { autoCallSchema, createAutoCall, type AutoCallSettings } from '@/modules/auto-call'
import { createCallsRepo } from '@/infrastructure/db/repositories/calls-repo'
import { products } from '@/infrastructure/db/schema'
import { createContainer } from '@/server/container'
import { createTestDb } from '../fixtures/db'
import { seedStore, testConfig } from '../fixtures/store'

const rules = { ...shopRules, zones: [{ id: 'dhaka', label: 'Inside Dhaka', charge: 6000 }] }

describe('auto-calling (F10)', () => {
  it('calls new orders; 1 confirms, 2 cancels, others and late answers change nothing', async () => {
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
    let s: AutoCallSettings = autoCallSchema.parse({
      on: true,
      providerUrl: 'https://ivr.test/x',
      script: 'Order {no}, {total}, {x}',
    })
    let on = true
    let fail = false
    const calls: { to: string; text: string; callbackUrl: string }[] = []
    let n = 0
    const a = createAutoCall({
      repo: createCallsRepo(db),
      settings: async () => ({ ...s, defaultScript: 'Default {no}' }),
      isOn: async () => on,
      caller: () => async (x) => {
        if (fail) throw new Error('down')
        calls.push(x)
      },
      order: async (storeId, id) => {
        const o = (await c.orders.getOrder(storeId, id))!
        return { orderNo: o.orderNo, phone: o.shipPhone, total: '৳360' }
      },
      confirm: async (storeId, id, to) => {
        const o = (await c.orders.getOrder(storeId, id))!
        if (o.status !== 'PENDING') return false
        await c.orders.changeStatus(storeId, id, to, null)
        return true
      },
      origin: async () => 'https://shop.test',
      token: () => `tok${++n}`,
    })
    const [o1, o2, o3, o4] = [await place(), await place(), await place(), await place()]
    await a.onPlaced(store, o1.id)
    expect(calls).toEqual([
      {
        to: '01711000001',
        text: `Order ${o1.orderNo}, ৳360, {x}`,
        callbackUrl: 'https://shop.test/api/calls/tok1',
      },
    ])
    await a.onPlaced(store, o2.id)
    s = { ...s, script: '' }
    await a.onPlaced(store, o3.id)
    expect(calls[2]!.text).toBe(`Default ${o3.orderNo}`)
    fail = true
    await a.onPlaced(store, o4.id)
    fail = false
    expect(await a.result('tok1', '1')).toBe('confirmed')
    await expect(a.result('tok1', '1')).rejects.toThrow('call.not_found')
    expect(await a.result('tok2', '2')).toBe('cancelled')
    expect(await a.result('tok3', '')).toBe('no_answer')
    await expect(a.result('tok4', '1')).rejects.toThrow('call.not_found')
    expect((await c.orders.getOrder(store, o1.id))!.status).toBe('CONFIRMED')
    expect((await c.orders.getOrder(store, o2.id))!.status).toBe('CANCELLED')
    expect((await a.recent(store)).map((r) => r.status).sort()).toEqual([
      'cancelled',
      'confirmed',
      'failed',
      'no_answer',
    ])
    // Off (setting, provider or module): no call.
    for (const change of [
      () => (s = { ...s, on: false }),
      () => (s = { ...s, on: true, providerUrl: '' }),
      () => ((s = { ...s, providerUrl: 'https://ivr.test/x' }), (on = false)),
    ]) {
      change()
      await a.onPlaced(store, o1.id)
    }
    expect(calls).toHaveLength(3)
    // A pending order already moved by hand: the answer is recorded, nothing moves.
    on = true
    const o5 = await place()
    await a.onPlaced(store, o5.id)
    await c.orders.changeStatus(store, o5.id, 'CANCELLED', null)
    expect(await a.result('tok5', '1')).toBe('no_answer')
  })

  it('is wired in the container (log calls, real order moves)', async () => {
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
    await c.plans.grant(store, 'autoCall')
    await c.features.setEnabled(store, 'autoCall', true)
    const { business, version } = await c.settings.get(store, { storeName: 'Shop' })
    await c.settings.saveBusiness(
      store,
      {
        ...business,
        autoCall: autoCallSchema.parse({ on: true, providerUrl: 'https://ivr.test/x' }),
      },
      version,
    )
    const o = await c.orders.placeOrder(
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
    const [call] = await c.autoCall.recent(store)
    expect(call).toMatchObject({ orderNo: o.orderNo, status: 'calling' })
    const { autoCalls } = await import('@/infrastructure/db/schema')
    const [row] = await db.select().from(autoCalls)
    expect(await c.autoCall.result(row!.token, '1')).toBe('confirmed')
    expect((await c.orders.getOrder(store, o.id))!.status).toBe('CONFIRMED')
    const o2 = await c.orders.placeOrder(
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
    await c.orders.changeStatus(store, o2.id, 'CANCELLED', null)
    const rows = await db.select().from(autoCalls)
    const t2 = rows.find((r) => r.orderId === o2.id)!.token
    expect(await c.autoCall.result(t2, '1')).toBe('no_answer')
  })
})
