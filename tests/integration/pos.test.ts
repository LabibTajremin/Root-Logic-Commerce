import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { createPos } from '@/modules/pos'
import { createPosRepo } from '@/infrastructure/db/repositories/pos-repo'
import { orders as ordersTable, products, productVariants } from '@/infrastructure/db/schema'
import { createContainer } from '@/server/container'
import { createTestDb } from '../fixtures/db'
import { seedStore, testConfig } from '../fixtures/store'

describe('POS (G5)', () => {
  it('opens a shift, sells delivered and paid with stock out, counts the drawer', async () => {
    const db = await createTestDb()
    const c = createContainer({
      config: testConfig(),
      db,
      onEventError: (e) => {
        throw e
      },
    })
    const store = await seedStore(db)
    const [tea, kurta, gone] = await db
      .insert(products)
      .values([
        {
          storeId: store,
          name: 'Tea',
          slug: 'tea',
          price: 30000,
          costPrice: 10000,
          stock: 5,
          status: 'active' as const,
          sku: 'TEA-1',
        },
        {
          storeId: store,
          name: 'Kurta',
          slug: 'kurta',
          price: 90000,
          stock: 2,
          status: 'active' as const,
          options: [{ name: 'Size', values: ['M'] }],
        },
        {
          storeId: store,
          name: 'Old',
          slug: 'old',
          price: 100,
          stock: 5,
          status: 'archived' as const,
        },
      ])
      .returning()
    const [m] = await db
      .insert(productVariants)
      .values({
        storeId: store,
        productId: kurta!.id,
        options: { Size: 'M' },
        price: 95000,
        stock: 2,
      })
      .returning()
    const pos = createPos({ repo: createPosRepo(db), recordSale: c.orders.recordSale })
    const sale = { items: [{ productId: tea!.id, quantity: 2 }], method: 'cash' as const }
    await expect(pos.sell(store, 'u1', sale)).rejects.toThrow('pos.no_shift')
    await expect(pos.summary(store, 'u1')).rejects.toThrow('pos.no_shift')
    await expect(pos.open(store, 'u1', -1)).rejects.toThrow('validation')
    await pos.open(store, 'u1', 100000)
    await expect(pos.open(store, 'u1', 0)).rejects.toThrow('pos.shift_open')
    expect(await pos.current(store, 'u2')).toBeNull()

    const a = await pos.sell(store, 'u1', { ...sale, discount: 5000 })
    expect(a.total).toBe(55000)
    const b = await pos.sell(store, 'u1', {
      items: [{ productId: kurta!.id, variantId: m!.id, quantity: 1 }],
      method: 'bkash',
      phone: '01711000001',
      name: 'Asha',
    })
    await expect(pos.sell(store, 'u1', { ...sale, phone: '123' })).rejects.toThrow('pos.phone')
    await expect(pos.sell(store, 'u1', { ...sale, discount: 999999 })).rejects.toThrow(
      'pos.discount',
    )
    await expect(
      pos.sell(store, 'u1', { items: [{ productId: gone!.id, quantity: 1 }], method: 'cash' }),
    ).rejects.toThrow('product.unavailable')
    await expect(
      pos.sell(store, 'u1', { items: [{ productId: kurta!.id, quantity: 1 }], method: 'cash' }),
    ).rejects.toThrow('product.unavailable')
    await expect(
      pos.sell(store, 'u1', { items: [{ productId: tea!.id, quantity: 99 }], method: 'cash' }),
    ).rejects.toThrow('stock.insufficient')

    const [row] = await db.select().from(ordersTable).where(eq(ordersTable.id, a.id))
    expect(row).toMatchObject({
      status: 'DELIVERED',
      source: 'pos',
      paymentStatus: 'paid',
      paidAmount: 55000,
      stockDeducted: true,
      shipName: 'Walk-in',
      shipPhone: '',
    })
    expect((await c.orders.getOrder(store, b.id))!.items[0]).toMatchObject({
      variantLabel: 'M',
      unitPrice: 95000,
    })
    expect((await db.select().from(products).where(eq(products.id, tea!.id)))[0]!.stock).toBe(3)
    expect(
      (await db.select().from(productVariants).where(eq(productVariants.id, m!.id)))[0]!.stock,
    ).toBe(1)

    expect(await pos.summary(store, 'u1')).toEqual({
      sales: 2,
      total: 150000,
      byMethod: { cash: 55000, bkash: 95000 },
      openingCash: 100000,
      expectedCash: 155000,
    })
    expect(await pos.close(store, 'u1', 150000)).toMatchObject({
      countedCash: 150000,
      difference: -5000,
    })
    expect(await pos.current(store, 'u1')).toBeNull()
    // A new shift with no cash sales yet expects only the opening cash.
    await pos.open(store, 'u1', 2000)
    await pos.sell(store, 'u1', { ...sale, method: 'card' })
    expect(await pos.summary(store, 'u1')).toMatchObject({ expectedCash: 2000 })
    expect(await c.pos.current(store, 'u1')).not.toBeNull()
  })
})
