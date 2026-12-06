import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { shopRules } from '@/modules/orders'
import {
  createPayments,
  paymentSettingsSchema,
  type Gateway,
  type PaymentSettings,
  type Verified,
} from '@/modules/payments'
import { createPaymentsRepo } from '@/infrastructure/db/repositories/payments-repo'
import { orders as ordersTable, products } from '@/infrastructure/db/schema'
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
  const [tea] = await db
    .insert(products)
    .values({ storeId: store, name: 'Tea', slug: 'tea', price: 30000, stock: 99, status: 'active' })
    .returning()
  const place = async () => {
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
    return (await createPaymentsRepo(db).payable(store, o.orderNo))!
  }
  return { db, c, store, place }
}

describe('online payment (C11)', () => {
  it('full, choice and advance; verified once; failures and wrong amounts never settle', async () => {
    const { db, store, place } = await setup()
    const repo = createPaymentsRepo(db)
    let s: PaymentSettings = paymentSettingsSchema.parse({
      provider: 'bkash',
      mode: 'choice',
      keys: { bkash: 'sealed:{"appKey":"k"}' },
    })
    let on = true
    let answer: (q: Record<string, string>) => Verified = (q) => ({
      ref: q.ref!,
      ok: true,
      amount: 999_999,
      providerRef: `T-${q.ref}`,
    })
    const started: string[] = []
    const gateway: Gateway = {
      start: async (p) => (
        started.push(`${p.ref}:${p.amount}:${p.returnUrl}`),
        `https://gw.test/${p.ref}`
      ),
      verify: async (q) => answer(q),
    }
    let n = 0
    const pay = createPayments({
      repo,
      gateways: (provider, creds, sandbox) => {
        expect([provider, creds, sandbox]).toEqual(['bkash', { appKey: 'k' }, true])
        return gateway
      },
      settings: async () => s,
      isOn: async () => on,
      open: (x) => x.replace('sealed:', ''),
      seal: (x) => `sealed:${x}`,
      ref: () => `ref${++n}`,
    })
    expect(await pay.offer(store)).toEqual({
      provider: 'bkash',
      mode: 'choice',
      advance: 'delivery',
      fixedAmount: 0,
    })

    const o = await place()
    const payable = { ...o, paidAmount: 0, payOnline: 0, customerEmail: null }
    // Choice + cash on delivery: nothing online.
    expect(await pay.begin(store, payable, false, 'https://shop.test')).toBeNull()
    const url = await pay.begin(store, payable, true, 'https://shop.test')
    expect(url).toBe('https://gw.test/ref1')
    expect(started).toEqual([`ref1:${o.total}:https://shop.test/api/payments/bkash/ref1`])
    const [row] = await db.select().from(ordersTable).where(eq(ordersTable.id, o.id))
    expect(row).toMatchObject({ payOnline: o.total, paymentMethod: 'bkash', paidAmount: 0 })

    await expect(pay.confirm(store, 'nagad', 'ref1', {})).rejects.toThrow('payment.not_found')
    await expect(pay.confirm(store, 'bkash', 'nope', {})).rejects.toThrow('payment.not_found')
    expect(await pay.confirm(store, 'bkash', 'ref1', { status: 'success' })).toEqual({
      orderNo: o.orderNo,
      ok: true,
    })
    // The webhook after the return: already settled.
    expect(await pay.confirm(store, 'bkash', 'ref1', {})).toEqual({ orderNo: o.orderNo, ok: true })
    expect(await repo.settle(store, 'ref1', 'again')).toBe(false)
    const [paid] = await db.select().from(ordersTable).where(eq(ordersTable.id, o.id))
    expect(paid).toMatchObject({ paidAmount: o.total, paymentRef: 'T-ref1', paymentStatus: 'paid' })
    await expect(
      pay.start(store, { ...payable, payOnline: o.total, paidAmount: o.total }, 'x'),
    ).rejects.toThrow('payment.nothing_due')

    // Advance: the delivery charge online, then a fixed amount; partial payment shows as due.
    s = { ...s, mode: 'advance' }
    const b = await place()
    const pb = { ...b, paidAmount: 0, payOnline: 0, customerEmail: 'a@x.test' }
    await pay.begin(store, pb, false, 'https://shop.test')
    expect(started.at(-1)).toBe(`ref2:6000:https://shop.test/api/payments/bkash/ref2`)
    s = { ...s, advance: 'fixed', fixedAmount: 5000 }
    await pay.begin(store, pb, false, 'https://shop.test')
    expect(started.at(-1)).toMatch(/^ref3:5000:/)
    await pay.begin(store, pb, true, 'https://shop.test')
    expect(started.at(-1)).toBe(`ref4:${b.total}:https://shop.test/api/payments/bkash/ref4`)

    // Wrong ref, too little, or not ok: failed, never paid.
    answer = () => ({ ref: 'other', ok: true, amount: 999_999, providerRef: 'X' })
    expect(await pay.confirm(store, 'bkash', 'ref2', {})).toEqual({ orderNo: b.orderNo, ok: false })
    expect(await pay.confirm(store, 'bkash', 'ref2', {})).toEqual({ orderNo: b.orderNo, ok: false })
    answer = (q) => ({ ref: q.ref!, ok: true, amount: 4999, providerRef: 'X' })
    expect(await pay.confirm(store, 'bkash', 'ref3', {})).toMatchObject({ ok: false })
    answer = (q) => ({ ref: q.ref!, ok: false, amount: 999_999, providerRef: 'X' })
    expect(await pay.confirm(store, 'bkash', 'ref4', {})).toMatchObject({ ok: false })
    // Retry from the thank-you page: the advance again, which settles as partly paid.
    await db.update(ordersTable).set({ payOnline: 6000 }).where(eq(ordersTable.id, b.id))
    const due = await pay.payable(store, b.orderNo)
    expect(due).toMatchObject({ id: b.id, payOnline: 6000, paidAmount: 0, customerEmail: null })
    await pay.start(store, due!, 'https://shop.test')
    answer = (q) => ({ ref: q.ref!, ok: true, amount: 6000, providerRef: 'ADV' })
    expect(await pay.confirm(store, 'bkash', 'ref5', {})).toMatchObject({ ok: true })
    const [partial] = await db.select().from(ordersTable).where(eq(ordersTable.id, b.id))
    expect(partial).toMatchObject({ paidAmount: 6000, paymentStatus: 'unpaid', paymentRef: 'ADV' })
    const tries = await pay.attempts(store, b.id)
    expect(tries.map((a) => `${a.amount}:${a.status}`).sort()).toEqual(
      [`${b.total}:failed`, '5000:failed', '6000:failed', '6000:paid'].sort(),
    )
    expect(tries.find((a) => a.status === 'paid')).toMatchObject({
      providerRef: 'ADV',
      orderNo: b.orderNo,
    })
    expect(await pay.payable(store, 99999)).toBeNull()

    // The gateway is down: the order stands, nothing to send the shopper to.
    const down = gateway.start
    gateway.start = async () => Promise.reject(new Error('down'))
    expect(await pay.begin(store, { ...(await place()), paidAmount: 0 }, true, 'o')).toBeNull()
    gateway.start = down
    // Full mode; and off (module or no keys or no gateway): cash on delivery only.
    s = { ...s, mode: 'full' }
    const c = await place()
    expect(
      await pay.begin(
        store,
        { ...c, paidAmount: 0, payOnline: 0, customerEmail: null },
        false,
        'o',
      ),
    ).toBe('https://gw.test/ref7')
    on = false
    expect(await pay.offer(store)).toBeNull()
    expect(await pay.begin(store, payable, true, 'o')).toBeNull()
    await expect(pay.start(store, { ...payable, payOnline: 10 }, 'o')).rejects.toThrow(
      'payment.nothing_due',
    )
    on = true
    s = { ...s, keys: {} }
    expect(await pay.offer(store)).toBeNull()
    s = paymentSettingsSchema.parse({})
    expect(await pay.offer(store)).toBeNull()

    expect(pay.sealKeys('sslcommerz', { storeId: ' ', storePassword: '' }, 'kept')).toBe('kept')
    expect(pay.sealKeys('sslcommerz', { storeId: '', storePassword: '' }, undefined)).toBe('')
    expect(pay.sealKeys('sslcommerz', { storeId: 's', storePassword: 'p' }, 'kept')).toBe(
      'sealed:{"storeId":"s","storePassword":"p"}',
    )
    expect(() => pay.sealKeys('sslcommerz', { storeId: 's', storePassword: '' }, 'kept')).toThrow()
  })

  it('is wired in the container with the log gateway', async () => {
    const { c, store, place } = await setup()
    for (const x of [c.plans.grant(store, 'onlinePayments')]) await x
    await c.features.setEnabled(store, 'onlinePayments', true)
    const { business, version } = await c.settings.get(store, { storeName: 'Shop' })
    await c.settings.saveBusiness(
      store,
      {
        ...business,
        payments: paymentSettingsSchema.parse({
          provider: 'sslcommerz',
          mode: 'full',
          keys: {
            sslcommerz: c.payments.sealKeys(
              'sslcommerz',
              { storeId: 's', storePassword: 'p' },
              undefined,
            ),
          },
        }),
      },
      version,
    )
    const o = await place()
    const url = await c.payments.begin(
      store,
      { ...o, paidAmount: 0, payOnline: 0, customerEmail: null },
      false,
      'https://shop.test',
    )
    const ref = /sslcommerz\/(\w+)\?status=success$/.exec(url!)![1]!
    expect(await c.payments.confirm(store, 'sslcommerz', ref, { status: 'success' })).toEqual({
      orderNo: o.orderNo,
      ok: true,
    })
    expect((await c.orders.getOrder(store, o.id))!).toMatchObject({
      paidAmount: o.total,
      paymentStatus: 'paid',
    })
  })
})
