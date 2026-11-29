import { eq } from 'drizzle-orm'
import { describe, expect, it } from 'vitest'
import { shopRules } from '@/modules/orders'
import { orders as ordersTable, products, productVariants } from '@/infrastructure/db/schema'
import { createContainer } from '@/server/container'
import { createTestDb } from '../fixtures/db'
import { seedStore, testConfig } from '../fixtures/store'

const zones = [{ id: 'dhaka', label: 'Inside Dhaka', charge: 6000 }]

describe('pre-order (A13)', () => {
  it('takes orders beyond stock only for pre-order products with the module on; stock may go below zero', async () => {
    const db = await createTestDb()
    const c = createContainer({
      config: testConfig(),
      db,
      onEventError: (e) => {
        throw e
      },
    })
    const store = await seedStore(db)
    const [lamp, cup] = await db
      .insert(products)
      .values([
        {
          storeId: store,
          name: 'Lamp',
          slug: 'lamp',
          price: 50000,
          stock: 0,
          status: 'active' as const,
          preOrder: true,
          preOrderNote: 'Ships in 2 weeks',
        },
        {
          storeId: store,
          name: 'Cup',
          slug: 'cup',
          price: 10000,
          stock: 1,
          status: 'active' as const,
        },
      ])
      .returning()
    const place = (productId: string, quantity: number, preOrder?: boolean) =>
      c.orders.placeOrder(
        store,
        {
          name: 'Asha',
          phone: '01711000001',
          address: 'House 1',
          area: 'Mirpur',
          district: 'Dhaka',
          zoneId: 'dhaka',
          items: [{ productId, quantity }],
        },
        { ...shopRules, zones, preOrder },
      )
    await expect(place(lamp!.id, 1)).rejects.toThrow('stock.insufficient')
    await expect(place(cup!.id, 2, true)).rejects.toThrow('stock.insufficient')
    const o = await place(lamp!.id, 2, true)
    const plain = await place(cup!.id, 1, true)
    const rows = await db.select().from(ordersTable)
    expect(rows.find((r) => r.id === o.id)!.preOrder).toBe(true)
    expect(rows.find((r) => r.id === plain.id)!.preOrder).toBe(false)
    expect((await c.orders.listOrders(store, {})).rows.find((r) => r.id === o.id)).toMatchObject({
      preOrder: true,
    })
    await c.orders.changeStatus(store, o.id, 'CONFIRMED', null)
    const [after] = await db.select().from(products).where(eq(products.id, lamp!.id))
    expect(after!.stock).toBe(-2)
    // Cancelled: the units come back.
    await c.orders.changeStatus(store, o.id, 'CANCELLED', null)
    expect((await db.select().from(products).where(eq(products.id, lamp!.id)))[0]!.stock).toBe(0)

    // A pre-order product's variants may go below zero too.
    await db
      .update(products)
      .set({ options: [{ name: 'Colour', values: ['Red'] }] })
      .where(eq(products.id, lamp!.id))
    const [red] = await db
      .insert(productVariants)
      .values({
        storeId: store,
        productId: lamp!.id,
        options: { Colour: 'Red' },
        price: 50000,
        stock: 0,
      })
      .returning()
    const v = await c.orders.placeOrder(
      store,
      {
        name: 'Asha',
        phone: '01711000001',
        address: 'House 1',
        area: 'Mirpur',
        district: 'Dhaka',
        zoneId: 'dhaka',
        items: [{ productId: lamp!.id, variantId: red!.id, quantity: 1 }],
      },
      { ...shopRules, zones, preOrder: true },
    )
    await c.orders.changeStatus(store, v.id, 'CONFIRMED', null)
    expect(
      (await db.select().from(productVariants).where(eq(productVariants.id, red!.id)))[0]!.stock,
    ).toBe(-1)
  })
})
