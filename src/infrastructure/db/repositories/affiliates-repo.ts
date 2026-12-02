import { and, eq, sql } from 'drizzle-orm'
import type { AffiliatesRepo } from '@/modules/affiliates'
import type { Db } from '../client'
import { affiliateCommissions, affiliates } from '../schema'

const sum = (status: string) =>
  sql<number>`coalesce(sum(${affiliateCommissions.amount}) filter (where ${affiliateCommissions.status} = ${status}), 0)::int`

export const createAffiliatesRepo = (db: Db): AffiliatesRepo => ({
  async add(storeId, a) {
    await db.insert(affiliates).values({ storeId, ...a })
  },
  list: (storeId) =>
    db
      .select({
        id: affiliates.id,
        name: affiliates.name,
        phone: affiliates.phone,
        code: affiliates.code,
        commissionPct: affiliates.commissionPct,
        orders: sql<number>`(count(${affiliateCommissions.id}) filter (where ${affiliateCommissions.status} <> 'void'))::int`,
        pending: sum('pending'),
        approved: sum('approved'),
        paid: sum('paid'),
      })
      .from(affiliates)
      .leftJoin(affiliateCommissions, eq(affiliateCommissions.affiliateId, affiliates.id))
      .where(eq(affiliates.storeId, storeId))
      .groupBy(affiliates.id)
      .orderBy(affiliates.name),
  async byCode(storeId, code) {
    const [a] = await db
      .select({ id: affiliates.id, commissionPct: affiliates.commissionPct })
      .from(affiliates)
      .where(and(eq(affiliates.storeId, storeId), eq(affiliates.code, code)))
    return a ?? null
  },
  async addCommission(storeId, c) {
    await db
      .insert(affiliateCommissions)
      .values({ storeId, ...c })
      .onConflictDoNothing()
  },
  async setStatus(storeId, orderId, from, to) {
    await db
      .update(affiliateCommissions)
      .set({ status: to })
      .where(
        and(
          eq(affiliateCommissions.storeId, storeId),
          eq(affiliateCommissions.orderId, orderId),
          eq(affiliateCommissions.status, from),
        ),
      )
  },
  async payOut(storeId, affiliateId) {
    const rows = await db
      .update(affiliateCommissions)
      .set({ status: 'paid', paidAt: new Date() })
      .where(
        and(
          eq(affiliateCommissions.storeId, storeId),
          eq(affiliateCommissions.affiliateId, affiliateId),
          eq(affiliateCommissions.status, 'approved'),
        ),
      )
      .returning({ amount: affiliateCommissions.amount })
    return rows.reduce((n, r) => n + r.amount, 0)
  },
})
