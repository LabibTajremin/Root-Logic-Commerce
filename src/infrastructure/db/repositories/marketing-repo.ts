import { and, desc, eq, isNotNull, lte, sql, type SQL } from 'drizzle-orm'
import type { MarketingRepo } from '@/modules/marketing'
import type { Db } from '../client'
import { ts } from './sql-time'
import {
  campaigns,
  customers,
  marketingOptOuts,
  marketingSends,
  orderItems,
  orders,
  products,
  reorderRules,
  storeDomains,
  stores,
} from '../schema'

const DAY = 86_400_000
// Correlated subqueries are spelled out with table names: Drizzle drops the qualifier on
// columns of a single-table select, which would make "store_id" = "store_id" always true.
const DELIVERED = sql.raw(
  `"orders"."status" in ('DELIVERED', 'PARTIAL_DELIVERED') and "orders"."deleted_at" is null`,
)
const deliveredAt = sql.raw(
  `(select min(e.created_at) from order_events e where e.order_id = "orders"."id" and e.to_status = 'DELIVERED')`,
)
const dueAt = sql`(${deliveredAt} + ${reorderRules.days} * interval '1 day')`
const LINE = `"orders"."id"::text || ':' || "order_items"."product_id"::text`
const lineRef = sql<string>`${sql.raw(LINE)}`
const notOptedOut = sql.raw(
  `not exists (select 1 from marketing_opt_outs x where x.store_id = "orders"."store_id" and x.phone = "orders"."ship_phone")`,
)
const notSent = (kind: 'reorder' | 'review', ref: string) =>
  sql.raw(
    `not exists (select 1 from marketing_sends m where m.store_id = "orders"."store_id" and m.kind = '${kind}' and m.ref = ${ref})`,
  )
const hasOrder = (where: SQL) =>
  sql`exists (select 1 from orders o where o.customer_id = "customers"."id" and o.deleted_at is null and ${where})`

const ruleOf = and(
  eq(reorderRules.storeId, orders.storeId),
  eq(reorderRules.productId, orderItems.productId),
)
const orderOf = eq(orders.id, orderItems.orderId)

export const createMarketingRepo = (db: Db): MarketingRepo => ({
  recipients: (storeId, s, channel, now) =>
    db
      .select({ phone: customers.phone, name: customers.name, email: customers.email })
      .from(customers)
      .where(
        and(
          eq(customers.storeId, storeId),
          sql.raw(
            `not exists (select 1 from marketing_opt_outs x where x.store_id = "customers"."store_id" and x.phone = "customers"."phone")`,
          ),
          channel === 'email' ? isNotNull(customers.email) : undefined,
          s.tags.length
            ? sql`${customers.tags} && array[${sql.join(
                s.tags.map((t) => sql`${t}`),
                sql`, `,
              )}]::text[]`
            : undefined,
          s.orderedWithinDays
            ? hasOrder(
                sql`o.created_at >= ${ts(new Date(now.getTime() - s.orderedWithinDays * DAY))}`,
              )
            : undefined,
          s.quietForDays
            ? sql`not ${hasOrder(sql`o.created_at >= ${ts(new Date(now.getTime() - s.quietForDays * DAY))}`)}`
            : undefined,
          s.productId
            ? hasOrder(
                sql`exists (select 1 from order_items i where i.order_id = o.id and i.product_id = ${s.productId})`,
              )
            : undefined,
          s.district ? hasOrder(sql`lower(o.ship_district) = lower(${s.district})`) : undefined,
        ),
      )
      .orderBy(customers.phone),
  async createCampaign(storeId, c) {
    const [row] = await db
      .insert(campaigns)
      .values({ storeId, ...c })
      .returning({ id: campaigns.id })
    return row!.id
  },
  campaigns: (storeId) =>
    db
      .select({
        id: campaigns.id,
        name: campaigns.name,
        channel: campaigns.channel,
        body: campaigns.body,
        segment: campaigns.segment,
        sendAt: campaigns.sendAt,
        status: campaigns.status,
        recipients: campaigns.recipients,
        createdAt: campaigns.createdAt,
      })
      .from(campaigns)
      .where(eq(campaigns.storeId, storeId))
      .orderBy(desc(campaigns.sendAt)),
  async cancel(storeId, id) {
    const done = await db
      .update(campaigns)
      .set({ status: 'cancelled' })
      .where(
        and(
          eq(campaigns.storeId, storeId),
          eq(campaigns.id, id),
          eq(campaigns.status, 'scheduled'),
        ),
      )
      .returning({ id: campaigns.id })
    return done.length > 0
  },
  claimDue: (now) =>
    db
      .update(campaigns)
      .set({ status: 'sent' })
      .where(and(eq(campaigns.status, 'scheduled'), lte(campaigns.sendAt, now)))
      .returning(),
  async setRecipients(id, n) {
    await db.update(campaigns).set({ recipients: n }).where(eq(campaigns.id, id))
  },
  async optOut(storeId, phone) {
    await db.insert(marketingOptOuts).values({ storeId, phone }).onConflictDoNothing()
  },
  rules: (storeId) =>
    db
      .select({ productId: reorderRules.productId, days: reorderRules.days })
      .from(reorderRules)
      .where(eq(reorderRules.storeId, storeId)),
  async setRule(storeId, productId, days) {
    const key = and(eq(reorderRules.storeId, storeId), eq(reorderRules.productId, productId))
    if (days === null) await db.delete(reorderRules).where(key)
    else
      await db
        .insert(reorderRules)
        .values({ storeId, productId, days })
        .onConflictDoUpdate({
          target: [reorderRules.storeId, reorderRules.productId],
          set: { days },
        })
  },
  dueReorders: (now) =>
    db
      .select({
        storeId: orders.storeId,
        ref: lineRef,
        orderNo: orders.orderNo,
        phone: orders.shipPhone,
        name: orders.shipName,
        product: orderItems.name,
      })
      .from(orderItems)
      .innerJoin(orders, orderOf)
      .innerJoin(reorderRules, ruleOf)
      .where(
        and(
          DELIVERED,
          sql`${dueAt} <= ${ts(now)}`,
          // Turning reminders on does not message every buyer from years past.
          sql`${dueAt} > ${ts(new Date(now.getTime() - 30 * DAY))}`,
          notSent('reorder', LINE),
          notOptedOut,
        ),
      ),
  dueReviews: (storeId, days, now) =>
    db
      .select({
        storeId: orders.storeId,
        ref: sql<string>`${orders.id}::text`,
        orderNo: orders.orderNo,
        phone: orders.shipPhone,
        name: orders.shipName,
        product: sql<string>`''`,
      })
      .from(orders)
      .where(
        and(
          eq(orders.storeId, storeId),
          DELIVERED,
          sql`${deliveredAt} <= ${ts(new Date(now.getTime() - days * DAY))}`,
          sql`${deliveredAt} > ${ts(new Date(now.getTime() - 30 * DAY))}`,
          notSent('review', `"orders"."id"::text`),
          notOptedOut,
        ),
      ),
  async recordSend(storeId, s) {
    const done = await db
      .insert(marketingSends)
      .values({ storeId, ...s })
      .onConflictDoNothing()
      .returning({ id: marketingSends.id })
    return done.length > 0
  },
  async open(storeId, token) {
    const [sent] = await db
      .update(marketingSends)
      .set({ openedAt: sql`coalesce(${marketingSends.openedAt}, now())` })
      .from(products)
      .where(
        and(
          eq(marketingSends.storeId, storeId),
          eq(marketingSends.token, token),
          eq(marketingSends.kind, 'reorder'),
          sql.raw(`"products"."id"::text = split_part("marketing_sends"."ref", ':', 2)`),
        ),
      )
      .returning({ slug: products.slug })
    return sent?.slug ?? null
  },
  async reorderStats(storeId, now) {
    const week = 7 * DAY
    const [lines] = await db
      .select({
        runningOut: sql<number>`(count(*) filter (where ${dueAt} <= ${ts(now)} and ${dueAt} > ${ts(new Date(now.getTime() - week))}))::int`,
        soon: sql<number>`(count(*) filter (where ${dueAt} > ${ts(now)} and ${dueAt} <= ${ts(new Date(now.getTime() + week))}))::int`,
      })
      .from(orderItems)
      .innerJoin(orders, orderOf)
      .innerJoin(reorderRules, ruleOf)
      .where(and(eq(orders.storeId, storeId), DELIVERED))
    const [sends] = await db
      .select({
        sent: sql<number>`count(*)::int`,
        opened: sql<number>`(count(*) filter (where ${marketingSends.openedAt} is not null))::int`,
        reordered: sql<number>`(count(*) filter (where ${sql.raw(
          `exists (select 1 from orders o join order_items i on i.order_id = o.id where o.store_id = "marketing_sends"."store_id" and o.ship_phone = "marketing_sends"."phone" and o.created_at > "marketing_sends"."created_at" and i.product_id::text = split_part("marketing_sends"."ref", ':', 2))`,
        )}))::int`,
      })
      .from(marketingSends)
      .where(and(eq(marketingSends.storeId, storeId), eq(marketingSends.kind, 'reorder')))
    return { ...lines!, ...sends! }
  },
  storeIds: async () => (await db.select({ id: stores.id }).from(stores)).map((s) => s.id),
  async host(storeId) {
    const [d] = await db
      .select({ host: storeDomains.host })
      .from(storeDomains)
      .where(eq(storeDomains.storeId, storeId))
      .orderBy(desc(storeDomains.primary))
      .limit(1)
    return d?.host ?? ''
  },
})
