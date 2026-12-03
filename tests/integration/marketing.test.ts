import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { shopRules } from '@/modules/orders'
import { createMarketing, reviewRequestSchema, type ReviewRequest } from '@/modules/marketing'
import { createMarketingRepo } from '@/infrastructure/db/repositories/marketing-repo'
import { createOutboxRepo } from '@/infrastructure/db/repositories/outbox-repo'
import {
  customers,
  messageOutbox,
  orderEvents,
  orders as ordersTable,
  products,
  storeDomains,
  stores,
} from '@/infrastructure/db/schema'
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
  const [tea, jam] = await db
    .insert(products)
    .values(
      ['Tea', 'Jam'].map((name) => ({
        storeId: store,
        name,
        slug: name.toLowerCase(),
        price: 30000,
        stock: 99,
        status: 'active' as const,
      })),
    )
    .returning()
  const place = async (phone: string, productId: string, district = 'Dhaka', at?: Date) => {
    const o = await c.orders.placeOrder(
      store,
      {
        name: `Buyer ${phone.slice(-2)}`,
        phone,
        address: 'House 1',
        area: 'Mirpur',
        district,
        zoneId: 'dhaka',
        items: [{ productId, quantity: 1 }],
      },
      rules,
    )
    if (at) await db.update(ordersTable).set({ createdAt: at }).where(eq(ordersTable.id, o.id))
    return o
  }
  const deliver = async (orderId: string, at: Date) => {
    await db.update(ordersTable).set({ status: 'DELIVERED' }).where(eq(ordersTable.id, orderId))
    await db.insert(orderEvents).values({ orderId, toStatus: 'DELIVERED', createdAt: at })
  }
  return { db, c, store, tea: tea!, jam: jam!, place, deliver }
}

describe('marketing (H6, H7, H8)', () => {
  it('H6: segments, reach and cost, schedules, sends once with an opt-out link, cancels', async () => {
    const { db, store, tea, jam, place } = await setup()
    const now = new Date('2026-11-20T10:00:00Z')
    await place('01711000001', tea.id, 'Dhaka', new Date(now.getTime() - 5 * DAY))
    await place('01711000002', jam.id, 'Sylhet', new Date(now.getTime() - 90 * DAY))
    await place('01711000003', tea.id, 'Sylhet', new Date(now.getTime() - 40 * DAY))
    await db
      .update(customers)
      .set({ tags: ['vip'], email: 'a@x.test' })
      .where(eq(customers.phone, '01711000001'))
    let on = true
    const m = createMarketing({
      repo: createMarketingRepo(db),
      enqueue: createOutboxRepo(db).enqueue,
      shop: async () => ({
        name: 'Tea House',
        origin: 'https://tea.test',
        reviewRequests: reviewRequestSchema.parse({}),
      }),
      isOn: async () => on,
      sign: (s) => `sig${s.length}`,
      token: () => crypto.randomUUID(),
      now: () => now,
    })
    const reach = (segment: object, channel: 'sms' | 'email' = 'sms', body = 'Hi') =>
      m.preview(store, { segment, channel, body }).then((r) => r.count)
    expect(await reach({})).toBe(3)
    expect(await reach({ tags: ['VIP'] })).toBe(1)
    expect(await reach({}, 'email')).toBe(1)
    expect(await reach({ orderedWithinDays: 30 })).toBe(1)
    expect(await reach({ quietForDays: 30 })).toBe(2)
    expect(await reach({ productId: tea.id })).toBe(2)
    expect(await reach({ district: 'sylhet' })).toBe(2)
    expect(await m.preview(store, { segment: {}, channel: 'sms', body: 'x'.repeat(200) })).toEqual({
      count: 3,
      cost: 210,
    })
    await expect(
      m.preview(store, { segment: { orderedWithinDays: -1 }, channel: 'sms', body: 'x' }),
    ).rejects.toThrow()

    const id = await m.schedule(store, {
      name: 'Eid',
      channel: 'sms',
      body: 'Hi {name}, Eid sale at {store}: {link} {other}',
      segment: { district: 'Sylhet' },
      sendAt: new Date(now.getTime() - 1000),
    })
    const later = await m.schedule(store, {
      name: 'Later',
      channel: 'email',
      body: 'Soon',
      segment: {},
      sendAt: new Date(now.getTime() + DAY),
    })
    expect(await m.sendDue()).toBe(2)
    expect(await m.sendDue()).toBe(0)
    const sent = await db.select().from(messageOutbox).orderBy(messageOutbox.recipient)
    expect(sent.map((s) => s.recipient)).toEqual(['01711000002', '01711000003'])
    expect(sent[0]!.body).toMatch(
      /^Hi Buyer 02, Eid sale at Tea House: https:\/\/tea\.test \{other\}\nhttps:\/\/tea\.test\/optout\?t=/,
    )
    const list = await m.campaigns(store)
    expect(list.map((x) => [x.name, x.status, x.recipients])).toEqual([
      ['Later', 'scheduled', 0],
      ['Eid', 'sent', 2],
    ])
    await expect(m.cancel(store, id)).rejects.toThrow('campaign.not_scheduled')
    await m.cancel(store, later)
    expect((await m.campaigns(store))[0]!.status).toBe('cancelled')

    const t = sent[0]!.body.split('t=')[1]!
    expect(await m.optOut(store, `${t}x`)).toBe(false)
    expect(await m.optOut(store, t)).toBe(true)
    expect(await m.optOut(store, t)).toBe(true)
    expect(await reach({})).toBe(2)

    // Email goes to the customer's email address.
    await m.schedule(store, {
      name: 'Mail',
      channel: 'email',
      body: 'Hi {name}',
      segment: {},
      sendAt: now,
    })
    expect(await m.sendDue()).toBe(1)
    expect(
      (await db.select().from(messageOutbox))
        .filter((x) => x.channel === 'email')
        .map((x) => x.recipient),
    ).toEqual(['a@x.test'])

    // Switched off after scheduling: spent, nothing queued.
    on = false
    await m.schedule(store, { name: 'Off', channel: 'sms', body: 'x', segment: {}, sendAt: now })
    expect(await m.sendDue()).toBe(0)
  })

  it('H7 re-order reminders and H8 review requests after delivery', async () => {
    const { db, store, tea, jam, place, deliver } = await setup()
    let now = new Date('2026-11-20T10:00:00Z')
    let review: ReviewRequest = { on: true, days: 3 }
    let on = true
    let n = 0
    const m = createMarketing({
      repo: createMarketingRepo(db),
      enqueue: createOutboxRepo(db).enqueue,
      shop: async () => ({ name: 'Tea House', origin: 'https://tea.test', reviewRequests: review }),
      isOn: async () => on,
      sign: (s) => `sig${s.length}`,
      token: () => `tok${++n}`,
      now: () => now,
    })
    await m.setRule(store, tea.id, '10')
    await m.setRule(store, jam.id, '20')
    await m.setRule(store, jam.id, '')
    expect(await m.rules(store)).toEqual([{ productId: tea.id, days: 10 }])
    await expect(m.setRule(store, tea.id, '0')).rejects.toThrow()

    const a = await place('01711000001', tea.id)
    const b = await place('01711000002', tea.id)
    const old = await place('01711000003', tea.id)
    await deliver(a.id, new Date(now.getTime() - 11 * DAY))
    await deliver(b.id, new Date(now.getTime() - 5 * DAY))
    await deliver(old.id, new Date(now.getTime() - 200 * DAY))
    expect(await m.reorderStats(store)).toEqual({
      runningOut: 1,
      soon: 1,
      sent: 0,
      opened: 0,
      reordered: 0,
    })

    // a: reminder (day 10 passed) and review (day 3 passed); b: review only; old: neither.
    expect(await m.sendDue()).toBe(3)
    expect(await m.sendDue()).toBe(0)
    const bodies = (await db.select().from(messageOutbox)).map((x) => x.body)
    expect(bodies).toContainEqual(
      expect.stringMatching(
        /^Buyer 01, running low on Tea\? Order again: https:\/\/tea\.test\/r\/tok1\n/,
      ),
    )
    expect(bodies).toContainEqual(expect.stringContaining('/review?o='))

    expect(await m.open(store, 'nope')).toBe('/')
    expect(await m.open(store, 'tok1')).toBe('/p/tea')
    await place('01711000001', tea.id)
    expect(await m.reorderStats(store)).toMatchObject({ sent: 1, opened: 1, reordered: 1 })

    // Off: nothing more goes out, even when due.
    now = new Date(now.getTime() + 10 * DAY)
    on = false
    expect(await m.sendDue()).toBe(0)
    on = true
    review = { on: false, days: 3 }
    expect(await m.sendDue()).toBe(1)
  })

  it('is wired in the container: signed opt-outs, store links, real tokens', async () => {
    const { db, c, store, tea, place, deliver } = await setup()
    await db.insert(storeDomains).values([
      { storeId: store, host: 'www.tea.test', primary: false },
      { storeId: store, host: 'tea.test', primary: true },
    ])
    const { business, version } = await c.settings.get(store, { storeName: 'Shop' })
    await c.settings.saveBusiness(
      store,
      { ...business, reviewRequests: { on: true, days: 1 } },
      version,
    )
    for (const f of ['reviewRequests', 'reorderReminders'] as const) {
      await c.plans.grant(store, f)
      await c.features.setEnabled(store, f, true)
    }
    await c.marketing.setRule(store, tea.id, '1')
    const o = await place('01711000009', tea.id)
    await deliver(o.id, new Date(Date.now() - 2 * DAY))
    expect(await c.marketing.optOut(store, 'MDE3.bad')).toBe(false)
    expect(await c.marketing.sendDue()).toBe(2)
    const bodies = (await db.select().from(messageOutbox)).map((m) => m.body).join('\n')
    expect(bodies).toMatch(/https:\/\/tea\.test\/r\/[\w-]{16}\n/)
    expect(bodies).toContain('https://tea.test/review?o=')
    const t = /optout\?t=(\S+)/.exec(bodies)![1]!
    expect(await c.marketing.optOut(store, t)).toBe(true)
  })

  it('a store without a domain still gets links (empty host)', async () => {
    const { db } = await setup()
    const [s] = await db.select().from(stores)
    expect(await createMarketingRepo(db).host(s!.id)).toBe('')
  })
})
