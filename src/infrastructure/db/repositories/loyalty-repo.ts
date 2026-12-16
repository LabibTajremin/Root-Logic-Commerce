import { and, desc, eq, gte, isNull, or, sql } from 'drizzle-orm'
import type { LoyaltyRepo } from '@/modules/loyalty'
import type { Db } from '../client'
import { ts } from './sql-time'
import { giftCardLedger, giftCards, orders, pointsLedger } from '../schema'

const card = {
  id: giftCards.id,
  code: giftCards.code,
  initial: giftCards.initial,
  balance: giftCards.balance,
  note: giftCards.note,
  expiresOn: giftCards.expiresOn,
  createdAt: giftCards.createdAt,
}

export const createLoyaltyRepo = (db: Db): LoyaltyRepo => ({
  addCard: (storeId, c) =>
    db.transaction(async (tx) => {
      const [row] = await tx
        .insert(giftCards)
        .values({
          storeId,
          code: c.code,
          initial: c.amount,
          balance: c.amount,
          note: c.note,
          expiresOn: c.expiresOn,
        })
        .returning({ id: giftCards.id })
      await tx.insert(giftCardLedger).values({ storeId, cardId: row!.id, amount: c.amount })
    }),
  cards: (storeId) =>
    db
      .select(card)
      .from(giftCards)
      .where(eq(giftCards.storeId, storeId))
      .orderBy(desc(giftCards.createdAt)),
  async card(storeId, code, day) {
    const [c] = await db
      .select(card)
      .from(giftCards)
      .where(
        and(
          eq(giftCards.storeId, storeId),
          eq(giftCards.code, code),
          or(isNull(giftCards.expiresOn), gte(giftCards.expiresOn, day)),
        ),
      )
    return c ?? null
  },
  redeem: (storeId, cardId, orderId, max) =>
    db.transaction(async (tx) => {
      // Row lock: two checkouts with one card cannot both spend the same balance.
      const [c] = await tx
        .select({ balance: giftCards.balance })
        .from(giftCards)
        .where(and(eq(giftCards.storeId, storeId), eq(giftCards.id, cardId)))
        .for('update')
      const used = Math.min(c!.balance, max)
      if (used <= 0) return 0
      await tx
        .update(giftCards)
        .set({ balance: c!.balance - used })
        .where(eq(giftCards.id, cardId))
      await tx.insert(giftCardLedger).values({ storeId, cardId, orderId, amount: -used })
      return used
    }),
  ledger: (storeId, cardId) =>
    db
      .select({
        amount: giftCardLedger.amount,
        orderNo: orders.orderNo,
        createdAt: giftCardLedger.createdAt,
      })
      .from(giftCardLedger)
      .leftJoin(orders, eq(orders.id, giftCardLedger.orderId))
      .where(and(eq(giftCardLedger.storeId, storeId), eq(giftCardLedger.cardId, cardId)))
      .orderBy(desc(giftCardLedger.createdAt)),
  async balance(storeId, phone, at) {
    const [r] = await db
      .select({
        n: sql<number>`greatest(coalesce(sum(${pointsLedger.points}) filter (where ${pointsLedger.expiresAt} is null or ${pointsLedger.expiresAt} > ${ts(at)}), 0), 0)::int`,
      })
      .from(pointsLedger)
      .where(and(eq(pointsLedger.storeId, storeId), eq(pointsLedger.phone, phone)))
    return r!.n
  },
  async addPoints(storeId, p) {
    const done = await db
      .insert(pointsLedger)
      .values({ storeId, ...p })
      .onConflictDoNothing()
      .returning({ id: pointsLedger.id })
    return done.length > 0
  },
  async spendLapse(storeId, phone, at) {
    const [r] = await db
      .select({
        never: sql<boolean>`coalesce(bool_or(${pointsLedger.expiresAt} is null), false)`,
        last: sql<Date | string | null>`max(${pointsLedger.expiresAt})`,
      })
      .from(pointsLedger)
      .where(
        and(
          eq(pointsLedger.storeId, storeId),
          eq(pointsLedger.phone, phone),
          eq(pointsLedger.kind, 'earn'),
          or(isNull(pointsLedger.expiresAt), sql`${pointsLedger.expiresAt} > ${ts(at)}`),
        ),
      )
    // Only called with usable points, so there is always an earning to take the date from.
    return r!.never ? null : new Date(r!.last!)
  },
  async earnedBy(storeId, orderId) {
    const [e] = await db
      .select({ phone: pointsLedger.phone, points: pointsLedger.points })
      .from(pointsLedger)
      .where(
        and(
          eq(pointsLedger.storeId, storeId),
          eq(pointsLedger.orderId, orderId),
          eq(pointsLedger.kind, 'earn'),
        ),
      )
    return e ?? null
  },
})
