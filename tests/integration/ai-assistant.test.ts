import { describe, expect, it } from 'vitest'
import { createAssistant, type Caller, type ChatModelPort, type ChatTool } from '@/modules/ai'
import { shopRules } from '@/modules/orders'
import { createAiActionsRepo } from '@/infrastructure/db/repositories/ai-actions-repo'
import { products } from '@/infrastructure/db/schema'
import { createAdminLookups } from '@/server/admin-lookups'
import { createContainer } from '@/server/container'
import { createTestDb } from '../fixtures/db'
import { seedStore, testConfig } from '../fixtures/store'

const use = { input: 100, output: 10, cacheRead: 0, cacheWrite: 0 }
const owner: Caller = { id: '00000000-0000-4000-8000-000000000001', can: () => true }

const setup = async () => {
  const db = await createTestDb()
  const c = createContainer({ config: testConfig(), db, onEventError: () => {} })
  const store = await seedStore(db)
  const [tea] = await db
    .insert(products)
    .values({
      storeId: store,
      name: 'Tea',
      slug: 'tea',
      price: 30000,
      compareAtPrice: 40000,
      stock: 2,
      lowStockThreshold: 5,
      status: 'active',
    })
    .returning()
  await c.plans.grant(store, 'aiAdmin')
  await c.features.setEnabled(store, 'aiAdmin', true)
  const order = await c.orders.placeOrder(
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
    { ...shopRules, zones: [{ id: 'dhaka', label: 'Inside Dhaka', charge: 6000 }] },
  )
  const admin = createAdminLookups({
    catalog: c.catalog,
    orders: c.orders,
    insights: c.insights,
    stock: c.stock,
    settings: (id) => c.settings.get(id, { storeName: 'Tea House' }),
  })
  const make = (model: ChatModelPort, lookups = admin) =>
    createAssistant({ model, usage: c.aiUsage, admin: lookups, actions: createAiActionsRepo(db) })
  return { c, store, tea: tea!, order, admin, make }
}

/** Runs the given tools in order; records what tools it was offered and what they said. */
const scripted = (
  steps: [string, Record<string, unknown>][],
  seen: string[],
  offered?: string[],
): ChatModelPort => ({
  async converse({ tools, onText, rules }) {
    seen.push(rules)
    offered?.push(...tools.map((t: ChatTool) => t.name))
    for (const [name, input] of steps)
      seen.push(await tools.find((t) => t.name === name)!.run(input))
    onText(' Done. ')
    return { model: 'claude-opus-5-5', usage: use, refused: false }
  },
})
const turn = [{ role: 'user' as const, text: 'help' }]

describe('Do it with AI (I5)', () => {
  it('answers with tables and turns every change into a proposal', async () => {
    const { c, store, order, make } = await setup()
    const seen: string[] = []
    const r = await make(
      scripted(
        [
          ['sales_summary', { range: 'today' }],
          ['stock_alerts', {}],
          ['find_orders', { status: 'PENDING' }],
          ['find_orders', { status: null }],
          [
            'propose_order_status',
            { order_nos: [order.orderNo, 99999], status: 'CONFIRMED', note: '' },
          ],
          ['propose_order_status', { order_nos: [99999], status: 'CONFIRMED', note: '' }],
          ['propose_stock_change', { slug: 'tea', delta: 10, note: 'Restock' }],
          ['propose_stock_change', { slug: 'tea', delta: -1, note: '' }],
          ['propose_stock_change', { slug: 'gone', delta: 1, note: '' }],
          ['propose_price', { slug: 'tea', price: 350 }],
          ['propose_price', { slug: 'gone', price: 1 }],
        ],
        seen,
      ),
    ).ask(store, owner, turn)
    expect(seen[0]).toContain('"Shop"')
    expect(r.text).toBe('Done.')
    expect(r.tables.map((t) => t.title)).toEqual([
      'Sales (today)',
      'Best sellers',
      'Low stock',
      'Orders',
      'Orders',
    ])
    expect(r.tables[1]!.rows).toEqual([['Tea', 1, '৳300']])
    expect(r.tables[2]!.rows).toEqual([['Tea', 2]])
    expect(r.tables[3]!.rows).toEqual([[`#${order.orderNo}`, 'Rahima', 'PENDING', '৳360']])
    expect(JSON.parse(seen[3]!)).toEqual([
      { no: order.orderNo, status: 'PENDING', name: 'Rahima', total: '৳360' },
    ])
    expect(JSON.parse(seen[6]!)).toEqual({ error: 'no such orders' })
    expect(JSON.parse(seen[9]!)).toEqual({ error: 'no such product' })
    expect(JSON.parse(seen[11]!)).toEqual({ error: 'no such product' })
    expect(r.proposals.map((p) => p.summary)).toEqual([
      `Move #${order.orderNo} to CONFIRMED`,
      'Add 10 Tea (now 2)',
      'Remove 1 Tea (now 2)',
      'Price of Tea: ৳300 → ৳350',
    ])
    // Nothing changed until Confirm.
    expect((await c.orders.getOrder(store, order.id))!.status).toBe('PENDING')
    expect(
      (await c.aiUsage.report(store)).features.find((f) => f.feature === 'admin'),
    ).toMatchObject({ units: 1 })
  })

  it('runs a proposal once on Confirm, re-checks the role and keeps it when running fails', async () => {
    const { c, store, tea, order, make } = await setup()
    const ask = (steps: [string, Record<string, unknown>][]) =>
      make(scripted(steps, [])).ask(store, owner, turn)
    const {
      proposals: [status, stockUp, price, cheaper],
    } = await ask([
      [
        'propose_order_status',
        { order_nos: [order.orderNo], status: 'CONFIRMED', note: 'Called the customer' },
      ],
      ['propose_stock_change', { slug: 'tea', delta: 10, note: 'Restock' }],
      ['propose_price', { slug: 'tea', price: 350 }],
      ['propose_price', { slug: 'tea', price: 500 }],
    ])
    const ai = make(scripted([], []))
    const staffNoStock: Caller = { id: owner.id, can: (p) => p !== 'stock.manage' }
    await expect(ai.confirm(store, staffNoStock, stockUp!.id)).rejects.toThrow('access.denied')
    await ai.confirm(store, owner, stockUp!.id)
    await expect(ai.confirm(store, owner, stockUp!.id)).rejects.toThrow('ai.action_gone')
    await ai.confirm(store, owner, status!.id)
    await ai.confirm(store, owner, price!.id)
    const p = (await c.catalog.getProduct(store, tea.id))!
    // 2 + 10 restocked − 1 taken by confirming the order.
    expect(p).toMatchObject({ price: 35000, stock: 11 })
    expect((await c.orders.getOrder(store, order.id))!.events.at(-1)).toMatchObject({
      note: 'Called the customer',
    })
    // ৳500 is above the compare-at price: refused, and the card stays to fix or cancel.
    await expect(ai.confirm(store, owner, cheaper!.id)).rejects.toThrow()
    await ai.cancel(store, cheaper!.id)
    await expect(ai.confirm(store, owner, cheaper!.id)).rejects.toThrow('ai.action_gone')
    const again = await ask([
      ['propose_order_status', { order_nos: [order.orderNo], status: 'CANCELLED', note: '' }],
    ])
    await ai.confirm(store, owner, again.proposals[0]!.id)
    expect((await c.orders.getOrder(store, order.id))!.events.at(-1)).toMatchObject({
      note: 'AI assistant',
    })
  })

  it('offers only what the caller may change; refuses bad input, refusals and failures', async () => {
    const { store, make, admin } = await setup()
    const offered: string[] = []
    await make(scripted([], [], offered)).ask(
      store,
      { id: owner.id, can: (p) => p === 'orders.manage' },
      turn,
    )
    expect(offered).toEqual([
      'sales_summary',
      'stock_alerts',
      'find_orders',
      'propose_order_status',
    ])
    const ai = make(scripted([], []))
    await expect(ai.ask(store, owner, [])).rejects.toThrow('ai.bad_chat')
    // A quiet day: the summary, and no best-sellers table.
    const quiet = await make(scripted([['sales_summary', { range: '7d' }]], []), {
      ...admin,
      sales: async () => ({ summary: [['Orders placed', 0]], top: [] }),
    }).ask(store, owner, turn)
    expect(quiet.tables.map((t) => t.title)).toEqual(['Sales (7d)'])
    const refusing = make({ converse: async () => ({ model: 'x', usage: use, refused: true }) })
    await expect(refusing.ask(store, owner, turn)).rejects.toThrow('ai.refused')
    const down = make({ converse: () => Promise.reject(new Error('overloaded')) })
    await expect(down.ask(store, owner, turn)).rejects.toThrow('overloaded')
  })
})
