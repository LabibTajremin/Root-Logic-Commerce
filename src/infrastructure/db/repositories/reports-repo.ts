import { and, eq, gte, isNull, lt, notInArray, sql } from 'drizzle-orm'
import { lostStatuses } from '@/modules/orders'
import type { ReportsRepo } from '@/modules/reports'
import type { Db } from '../client'
import { ts } from './sql-time'
import { categories, customers, orderItems, orders, products, reportSends, stores } from '../schema'

const DELIVERED = sql`${orders.status} in ('DELIVERED', 'PARTIAL_DELIVERED')`
// A sale: an order in the range that was not lost (cancelled or returned) nor trashed.
const sold = (storeId: string, r: { start: Date; end: Date }) =>
  and(
    eq(orders.storeId, storeId),
    gte(orders.createdAt, r.start),
    lt(orders.createdAt, r.end),
    notInArray(orders.status, [...lostStatuses]),
    isNull(orders.deletedAt),
  )
const lineValue = sql<number>`coalesce(sum(${orderItems.unitPrice} * ${orderItems.quantity}), 0)::int`
const units = sql<number>`coalesce(sum(${orderItems.quantity}), 0)::int`

export const createReportsRepo = (db: Db): ReportsRepo => ({
  sales: (storeId, r) => {
    const day = sql<string>`to_char(${orders.createdAt} at time zone 'Asia/Dhaka', 'YYYY-MM-DD')`
    return db
      .select({
        day,
        orders: sql<number>`count(*)::int`,
        delivered: sql<number>`(count(*) filter (where ${DELIVERED}))::int`,
        value: sql<number>`coalesce(sum(${orders.total}), 0)::int`,
      })
      .from(orders)
      .where(sold(storeId, r))
      .groupBy(day)
      .orderBy(day)
  },
  products: (storeId, r) =>
    db
      .select({ name: orderItems.name, units, value: lineValue })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(sold(storeId, r))
      .groupBy(orderItems.name)
      .orderBy(sql`${lineValue} desc`),
  categories: (storeId, r) => {
    const name = sql<string>`coalesce(${categories.name}, '—')`
    return db
      .select({ name, units, value: lineValue })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .leftJoin(products, eq(products.id, orderItems.productId))
      .leftJoin(categories, eq(categories.id, products.categoryId))
      .where(sold(storeId, r))
      .groupBy(name)
      .orderBy(sql`${lineValue} desc`)
  },
  customers: (storeId, r) =>
    db
      .select({
        name: customers.name,
        phone: customers.phone,
        orders: sql<number>`count(*)::int`,
        value: sql<number>`coalesce(sum(${orders.total}), 0)::int`,
      })
      .from(orders)
      .innerJoin(customers, eq(customers.id, orders.customerId))
      .where(sold(storeId, r))
      .groupBy(customers.id)
      .orderBy(sql`sum(${orders.total}) desc`)
      .limit(100),
  async slow(storeId, since) {
    const last = sql<Date | string | null>`(
      select max(o."created_at") from "order_items" oi
      join "orders" o on o."id" = oi."order_id"
      where oi."product_id" = "products"."id" and o."status" not in ('CANCELLED')
    )`
    const rows = await db
      .select({ name: products.name, stock: products.stock, lastSold: last })
      .from(products)
      .where(
        and(
          eq(products.storeId, storeId),
          eq(products.status, 'active'),
          sql`(${last} is null or ${last} < ${ts(since)})`,
        ),
      )
      .orderBy(sql`${last} asc nulls first`, products.name)
    return rows.map((x) => ({ ...x, lastSold: x.lastSold === null ? null : new Date(x.lastSold) }))
  },
  stock: (storeId) =>
    db
      .select({ name: products.name, stock: products.stock, cost: products.costPrice })
      .from(products)
      .where(and(eq(products.storeId, storeId), eq(products.status, 'active')))
      .orderBy(products.name),
  async day(storeId, r) {
    const [x] = await db
      .select({
        placed: sql<number>`count(*)::int`,
        delivered: sql<number>`(count(*) filter (where ${DELIVERED}))::int`,
        value: sql<number>`coalesce(sum(${orders.total}) filter (where ${DELIVERED}), 0)::int`,
        pending: sql<number>`(count(*) filter (where ${orders.status} = 'PENDING'))::int`,
      })
      .from(orders)
      .where(
        and(
          eq(orders.storeId, storeId),
          gte(orders.createdAt, r.start),
          lt(orders.createdAt, r.end),
        ),
      )
    return x!
  },
  storeIds: async () =>
    (await db.select({ id: stores.id }).from(stores).where(eq(stores.active, true))).map(
      (s) => s.id,
    ),
  async markSent(storeId, day) {
    const rows = await db
      .insert(reportSends)
      .values({ storeId, day })
      .onConflictDoNothing()
      .returning({ day: reportSends.day })
    return rows.length > 0
  },
})
