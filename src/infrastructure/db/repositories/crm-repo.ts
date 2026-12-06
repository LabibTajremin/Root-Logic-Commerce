import { and, asc, count, desc, eq, ilike, isNull, lte, or, sql } from 'drizzle-orm'
import type { CrmRepo, CustomerRow } from '@/modules/customers'
import type { Db } from '../client'
import { customerNotes, customers, followUps, orders } from '../schema'

const DELIVERED = sql`${orders.status} in ('DELIVERED', 'PARTIAL_DELIVERED')`
const RETURNED = sql`${orders.status} in ('RETURNED', 'RETURNING', 'RETURN_RECEIVED', 'RETURN_MISSING')`

const rows = (db: Db) =>
  db
    .select({
      id: customers.id,
      name: customers.name,
      phone: customers.phone,
      tags: customers.tags,
      orders: sql<number>`count(${orders.id})::int`,
      delivered: sql<number>`(count(${orders.id}) filter (where ${DELIVERED}))::int`,
      returned: sql<number>`(count(${orders.id}) filter (where ${RETURNED}))::int`,
      ltv: sql<number>`coalesce(sum(${orders.total}) filter (where ${DELIVERED}), 0)::int`,
      lastOrderAt: sql<Date | null>`max(${orders.createdAt})`,
    })
    .from(customers)
    // Orders in the Trash are not the customer's history.
    .leftJoin(orders, and(eq(orders.customerId, customers.id), isNull(orders.deletedAt)))

const toRow = (r: Omit<CustomerRow, 'lastOrderAt'> & { lastOrderAt: Date | string | null }) => ({
  ...r,
  lastOrderAt: r.lastOrderAt === null ? null : new Date(r.lastOrderAt),
})

export const createCrmRepo = (db: Db): CrmRepo => ({
  async list(storeId, { q, tag }) {
    const found = await rows(db)
      .where(
        and(
          eq(customers.storeId, storeId),
          q ? or(ilike(customers.name, `%${q}%`), ilike(customers.phone, `%${q}%`)) : undefined,
          tag ? sql`${tag} = any(${customers.tags})` : undefined,
        ),
      )
      .groupBy(customers.id)
      .orderBy(sql`max(${orders.createdAt}) desc nulls last`)
      .limit(100)
    return found.map(toRow)
  },
  async get(storeId, id) {
    const [r] = await rows(db)
      .where(and(eq(customers.storeId, storeId), eq(customers.id, id)))
      .groupBy(customers.id)
    return r ? toRow(r) : null
  },
  async setTags(storeId, id, tags) {
    await db
      .update(customers)
      .set({ tags })
      .where(and(eq(customers.storeId, storeId), eq(customers.id, id)))
  },
  notes: (storeId, customerId) =>
    db
      .select({
        id: customerNotes.id,
        text: customerNotes.text,
        createdAt: customerNotes.createdAt,
      })
      .from(customerNotes)
      .where(and(eq(customerNotes.storeId, storeId), eq(customerNotes.customerId, customerId)))
      .orderBy(desc(customerNotes.createdAt)),
  async addNote(storeId, customerId, text, by) {
    await db.insert(customerNotes).values({ storeId, customerId, text, createdBy: by })
  },
  async addFollowUp(storeId, f) {
    await db.insert(followUps).values({
      storeId,
      customerId: f.customerId,
      orderId: f.orderId,
      dueOn: f.dueOn,
      note: f.note,
      createdBy: f.by,
    })
  },
  async followUps(storeId, f) {
    const list = await db
      .select({
        id: followUps.id,
        dueOn: followUps.dueOn,
        note: followUps.note,
        done: followUps.done,
        customerId: customers.id,
        customerName: customers.name,
        customerPhone: customers.phone,
        orderId: orders.id,
        orderNo: orders.orderNo,
      })
      .from(followUps)
      .leftJoin(customers, eq(customers.id, followUps.customerId))
      .leftJoin(orders, eq(orders.id, followUps.orderId))
      .where(
        and(
          eq(followUps.storeId, storeId),
          eq(followUps.done, !f.open),
          f.customerId ? eq(followUps.customerId, f.customerId) : undefined,
          f.orderId ? eq(followUps.orderId, f.orderId) : undefined,
        ),
      )
      .orderBy(asc(followUps.dueOn), asc(followUps.createdAt))
    return list.map((r) => ({
      id: r.id,
      dueOn: r.dueOn,
      note: r.note,
      done: r.done,
      customer: r.customerId
        ? { id: r.customerId, name: r.customerName!, phone: r.customerPhone! }
        : null,
      order: r.orderId ? { id: r.orderId, no: r.orderNo! } : null,
    }))
  },
  async setDone(storeId, id, done) {
    await db
      .update(followUps)
      .set({ done })
      .where(and(eq(followUps.storeId, storeId), eq(followUps.id, id)))
  },
  async dueCount(storeId, day) {
    const [r] = await db
      .select({ n: count() })
      .from(followUps)
      .where(
        and(eq(followUps.storeId, storeId), eq(followUps.done, false), lte(followUps.dueOn, day)),
      )
    return r!.n
  },
})
