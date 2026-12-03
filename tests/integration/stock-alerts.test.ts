import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { createStockAlerts } from '@/modules/stock-alerts'
import { createAlertsRepo } from '@/infrastructure/db/repositories/alerts-repo'
import { createOutboxRepo } from '@/infrastructure/db/repositories/outbox-repo'
import { messageOutbox, products } from '@/infrastructure/db/schema'
import { createContainer } from '@/server/container'
import { createTestDb } from '../fixtures/db'
import { seedStore, testConfig } from '../fixtures/store'

describe('back in stock (A14)', () => {
  it('waits once per phone, sends once on restock, counts per product', async () => {
    const db = await createTestDb()
    const store = await seedStore(db)
    const [tea, jam] = await db
      .insert(products)
      .values(
        ['Tea', 'Jam'].map((name) => ({
          storeId: store,
          name,
          slug: name.toLowerCase(),
          price: 30000,
          stock: 0,
          status: 'active' as const,
        })),
      )
      .returning()
    let on = true
    const a = createStockAlerts({
      repo: createAlertsRepo(db),
      enqueue: createOutboxRepo(db).enqueue,
      shop: async () => ({ name: 'Tea House', origin: 'https://tea.test' }),
      isOn: async () => on,
    })
    await expect(a.subscribe(store, tea!.id, '123')).rejects.toThrow('alert.phone')
    await a.subscribe(store, tea!.id, '01711 000001')
    await a.subscribe(store, tea!.id, '+8801711000001')
    await a.subscribe(store, tea!.id, '01711000002')
    await a.subscribe(store, jam!.id, '01711000001')
    expect(await a.sendDue()).toBe(0)
    await db.update(products).set({ stock: 5 }).where(eq(products.id, tea!.id))
    on = false
    expect(await a.sendDue()).toBe(0)
    await expect(a.subscribe(store, tea!.id, '01711000003')).rejects.toThrow('alert.off')
    on = true
    expect(await a.sendDue()).toBe(2)
    expect(await a.sendDue()).toBe(0)
    const sent = await db.select().from(messageOutbox)
    expect(sent.map((m) => m.body)).toEqual([
      'Tea is back at Tea House: https://tea.test/p/tea',
      'Tea is back at Tea House: https://tea.test/p/tea',
    ])
    // After the SMS the same phone may ask again.
    await a.subscribe(store, tea!.id, '01711000001')
    expect(await a.waiting(store)).toEqual([
      { productId: jam!.id, name: 'Jam', waiting: 1, sent: 0 },
      { productId: tea!.id, name: 'Tea', waiting: 1, sent: 2 },
    ])
  })

  it('is wired in the container', async () => {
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
        stock: 3,
        status: 'active',
      })
      .returning()
    await c.plans.grant(store, 'backInStock')
    await c.features.setEnabled(store, 'backInStock', true)
    await c.alerts.subscribe(store, tea!.id, '01711000001')
    expect(await c.alerts.sendDue()).toBe(1)
    expect((await db.select().from(messageOutbox))[0]!.body).toMatch(
      /^Tea is back at .+: https:\/\/\S*\/p\/tea$/,
    )
  })
})
