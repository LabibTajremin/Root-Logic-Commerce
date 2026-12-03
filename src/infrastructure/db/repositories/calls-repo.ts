import { and, desc, eq } from 'drizzle-orm'
import type { CallsRepo } from '@/modules/auto-call'
import type { Db } from '../client'
import { autoCalls, orders } from '../schema'

export const createCallsRepo = (db: Db): CallsRepo => ({
  async add(storeId, c) {
    await db.insert(autoCalls).values({ storeId, ...c })
  },
  async waiting(token) {
    const [w] = await db
      .select({ id: autoCalls.id, storeId: autoCalls.storeId, orderId: autoCalls.orderId })
      .from(autoCalls)
      .where(and(eq(autoCalls.token, token), eq(autoCalls.status, 'calling')))
    return w ?? null
  },
  async set(id, status, digit) {
    await db
      .update(autoCalls)
      .set({ status, digit, answeredAt: new Date() })
      .where(eq(autoCalls.id, id))
  },
  recent: (storeId, limit) =>
    db
      .select({
        id: autoCalls.id,
        orderNo: orders.orderNo,
        phone: autoCalls.phone,
        status: autoCalls.status,
        createdAt: autoCalls.createdAt,
      })
      .from(autoCalls)
      .innerJoin(orders, eq(orders.id, autoCalls.orderId))
      .where(eq(autoCalls.storeId, storeId))
      .orderBy(desc(autoCalls.createdAt))
      .limit(limit),
})
