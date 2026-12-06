import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { averageCost, createPurchases } from '@/modules/purchases'
import { createPurchasesRepo } from '@/infrastructure/db/repositories/purchases-repo'
import { products, stockMovements } from '@/infrastructure/db/schema'
import { createContainer } from '@/server/container'
import { createTestDb } from '../fixtures/db'
import { seedStore, testConfig } from '../fixtures/store'

describe('purchases and suppliers (G4)', () => {
  it('orders, receives into stock at the average cost, cancels, and tracks what is owed', async () => {
    const db = await createTestDb()
    const [store, other] = [await seedStore(db), await seedStore(db, 'other')]
    const [tea, shirt, theirs] = await db
      .insert(products)
      .values([
        {
          storeId: store,
          name: 'Tea',
          slug: 'tea',
          price: 30000,
          costPrice: 10000,
          stock: 10,
          status: 'active' as const,
        },
        {
          storeId: store,
          name: 'Shirt',
          slug: 'shirt',
          price: 90000,
          stock: 0,
          status: 'active' as const,
          options: [{ name: 'Size', values: ['M'] }],
        },
        {
          storeId: other,
          name: 'Jam',
          slug: 'jam',
          price: 1000,
          stock: 0,
          status: 'active' as const,
        },
      ])
      .returning()
    const p = createPurchases({
      repo: createPurchasesRepo(db),
      now: () => new Date('2026-11-20T20:00:00Z'),
    })
    expect(p.today()).toBe('2026-11-21')
    await expect(p.addSupplier(store, { name: ' ' })).rejects.toThrow()
    const s = await p.addSupplier(store, { name: 'Rahman Traders', phone: '01700000000' })
    const elsewhere = await p.addSupplier(other, { name: 'Other' })
    const line = (productId: string, quantity = 10, unitCost = 20000) => ({
      productId,
      quantity,
      unitCost,
    })
    await expect(p.order(store, { supplierId: elsewhere, lines: [line(tea!.id)] })).rejects.toThrow(
      'purchase.supplier',
    )
    await expect(p.order(store, { supplierId: s, lines: [line(shirt!.id)] })).rejects.toThrow(
      'purchase.product',
    )
    await expect(p.order(store, { supplierId: s, lines: [line(theirs!.id)] })).rejects.toThrow(
      'purchase.product',
    )
    await expect(p.order(store, { supplierId: s, lines: [] })).rejects.toThrow()
    expect(
      await p.order(store, {
        supplierId: s,
        note: 'Eid stock',
        lines: [line(tea!.id), line(tea!.id, 5, 40000)],
      }),
    ).toBe(1)
    expect(await p.order(store, { supplierId: s, lines: [line(tea!.id, 1, 1)] })).toBe(2)

    const [first, second] = (await p.list(store)).reverse()
    expect(first).toMatchObject({
      no: 1,
      supplier: 'Rahman Traders',
      status: 'ordered',
      total: 400000,
      note: 'Eid stock',
    })
    expect(first!.lines).toEqual([
      { product: 'Tea', quantity: 10, unitCost: 20000 },
      { product: 'Tea', quantity: 5, unitCost: 40000 },
    ])
    expect((await p.suppliers(store))[0]).toMatchObject({ name: 'Rahman Traders', due: 0 })

    await p.receive(store, first!.id, 'u1')
    await expect(p.receive(store, first!.id, 'u1')).rejects.toThrow('purchase.not_open')
    const [after] = await db.select().from(products).where(eq(products.id, tea!.id))
    // 10 @ ৳100 + 10 @ ৳200 → ৳150; then + 5 @ ৳400 → (20 × 150 + 5 × 400) / 25 = ৳200.
    expect(after).toMatchObject({ stock: 25, costPrice: 20000 })
    const moves = await db
      .select()
      .from(stockMovements)
      .where(eq(stockMovements.productId, tea!.id))
    expect(moves.map((m) => [m.delta, m.reason, m.note])).toEqual([
      [10, 'purchase', 'PO #1'],
      [5, 'purchase', 'PO #1'],
    ])
    await p.cancel(store, second!.id)
    await expect(p.cancel(store, second!.id)).rejects.toThrow('purchase.not_open')
    await expect(p.receive(store, second!.id, null)).rejects.toThrow('purchase.not_open')

    await p.pay(store, { supplierId: s, amount: 150000, paidOn: '2026-11-21' })
    await expect(
      p.pay(store, { supplierId: elsewhere, amount: 1, paidOn: '2026-11-21' }),
    ).rejects.toThrow('purchase.supplier')
    await expect(p.pay(store, { supplierId: s, amount: 0, paidOn: '2026-11-21' })).rejects.toThrow()
    expect((await p.suppliers(store))[0]!.due).toBe(250000)
    expect(await p.suppliers(other)).toMatchObject([{ name: 'Other', due: 0 }])
    expect(averageCost(0, 999, 3, 500)).toBe(500)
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
    expect(c.purchases.today()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})
