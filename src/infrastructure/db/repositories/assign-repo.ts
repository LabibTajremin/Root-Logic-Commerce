import { and, desc, eq, gte, inArray, lt, sql } from 'drizzle-orm'
import type { AssignRepo } from '@/modules/assign'
import type { Db } from '../client'
import { assignments, orders } from '../schema'

const is = (list: string) =>
  sql<number>`(count(*) filter (where ${orders.status} in (${sql.raw(list)})))::int`
const OPEN = `'PENDING', 'ON_HOLD', 'SCHEDULED'`
const SHIPPED = `'SHIPPED', 'COURIER_HOLD', 'PARTIAL_DELIVERED', 'DELIVERED', 'RETURNING', 'RETURN_RECEIVED', 'RETURN_MISSING'`
const DELIVERED = `'DELIVERED', 'PARTIAL_DELIVERED'`
const RETURNED = `'RETURNED', 'RETURNING', 'RETURN_RECEIVED', 'RETURN_MISSING'`

export const createAssignRepo = (db: Db): AssignRepo => ({
  async current(storeId, kind, ref) {
    const [row] = await db
      .select({ userId: assignments.userId })
      .from(assignments)
      .where(
        and(eq(assignments.storeId, storeId), eq(assignments.kind, kind), eq(assignments.ref, ref)),
      )
    return row?.userId ?? null
  },
  async set(storeId, a) {
    await db
      .insert(assignments)
      .values({ storeId, ...a })
      .onConflictDoUpdate({
        target: [assignments.storeId, assignments.kind, assignments.ref],
        set: { userId: a.userId, day: a.day },
      })
  },
  async lastFor(storeId, phone) {
    const [row] = await db
      .select({ userId: assignments.userId })
      .from(assignments)
      .where(and(eq(assignments.storeId, storeId), eq(assignments.phone, phone)))
      .orderBy(desc(assignments.createdAt))
      .limit(1)
    return row?.userId ?? null
  },
  async countsOn(storeId, day) {
    const rows = await db
      .select({ userId: assignments.userId, n: sql<number>`count(*)::int` })
      .from(assignments)
      .where(and(eq(assignments.storeId, storeId), eq(assignments.day, day)))
      .groupBy(assignments.userId)
    return new Map(rows.map((r) => [r.userId, r.n]))
  },
  report: (storeId, r) =>
    db
      .select({
        userId: assignments.userId,
        orders: sql<number>`count(*)::int`,
        open: is(OPEN),
        confirmed: sql<number>`(count(*) filter (where ${orders.status} not in (${sql.raw(OPEN)}, 'CANCELLED')))::int`,
        shipped: is(SHIPPED),
        delivered: is(DELIVERED),
        returned: is(RETURNED),
        cancelled: is(`'CANCELLED'`),
        deliveredValue: sql<number>`coalesce(sum(${orders.total}) filter (where ${orders.status} in (${sql.raw(DELIVERED)})), 0)::int`,
      })
      .from(assignments)
      .innerJoin(orders, sql`${orders.id}::text = ${assignments.ref}`)
      .where(
        and(
          eq(assignments.storeId, storeId),
          eq(assignments.kind, 'order'),
          gte(orders.createdAt, r.start),
          lt(orders.createdAt, r.end),
        ),
      )
      .groupBy(assignments.userId),
  async assignees(storeId, orderIds) {
    if (orderIds.length === 0) return new Map()
    const rows = await db
      .select({ ref: assignments.ref, userId: assignments.userId })
      .from(assignments)
      .where(
        and(
          eq(assignments.storeId, storeId),
          eq(assignments.kind, 'order'),
          inArray(assignments.ref, orderIds),
        ),
      )
    return new Map(rows.map((r) => [r.ref, r.userId]))
  },
})
