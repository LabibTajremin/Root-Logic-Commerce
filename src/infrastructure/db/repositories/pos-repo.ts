import { and, eq, isNull, sql } from 'drizzle-orm'
import type { PosRepo } from '@/modules/pos'
import type { Db } from '../client'
import { orders, posShifts } from '../schema'

export const createPosRepo = (db: Db): PosRepo => ({
  async open(storeId, userId, openingCash) {
    const done = await db
      .insert(posShifts)
      .values({ storeId, userId, openingCash })
      .onConflictDoNothing()
      .returning({ id: posShifts.id })
    return done.length > 0
  },
  async current(storeId, userId) {
    const [s] = await db
      .select({
        id: posShifts.id,
        openingCash: posShifts.openingCash,
        openedAt: posShifts.openedAt,
      })
      .from(posShifts)
      .where(
        and(
          eq(posShifts.storeId, storeId),
          eq(posShifts.userId, userId),
          isNull(posShifts.closedAt),
        ),
      )
    return s ?? null
  },
  async summary(storeId, shiftId) {
    const rows = await db
      .select({
        method: orders.paymentMethod,
        n: sql<number>`count(*)::int`,
        total: sql<number>`sum(${orders.total})::int`,
      })
      .from(orders)
      .where(and(eq(orders.storeId, storeId), eq(orders.shiftId, shiftId)))
      .groupBy(orders.paymentMethod)
    return {
      sales: rows.reduce((n, r) => n + r.n, 0),
      total: rows.reduce((n, r) => n + r.total, 0),
      byMethod: Object.fromEntries(rows.map((r) => [r.method, r.total])),
    }
  },
  async close(storeId, shiftId, countedCash) {
    await db
      .update(posShifts)
      .set({ countedCash, closedAt: new Date() })
      .where(and(eq(posShifts.storeId, storeId), eq(posShifts.id, shiftId)))
  },
})
