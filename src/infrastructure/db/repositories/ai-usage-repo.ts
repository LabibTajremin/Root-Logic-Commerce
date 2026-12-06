import { and, eq, gt, sql, sum } from 'drizzle-orm'
import type { AiUsageRepo } from '@/modules/ai'
import type { Db } from '../client'
import { aiQuotas, aiUsage } from '../schema'

export const createAiUsageRepo = (db: Db): AiUsageRepo => ({
  async reserve(storeId, feature, period, cap) {
    if (cap < 1) return false
    // One statement: concurrent callers serialise on the row, so units never pass cap.
    const rows = await db
      .insert(aiUsage)
      .values({ storeId, feature, period, units: 1 })
      .onConflictDoUpdate({
        target: [aiUsage.storeId, aiUsage.feature, aiUsage.period],
        set: { units: sql`${aiUsage.units} + 1` },
        setWhere: sql`${aiUsage.units} < ${cap}`,
      })
      .returning({ units: aiUsage.units })
    return rows.length > 0
  },
  async refund(storeId, feature, period) {
    await db
      .update(aiUsage)
      .set({ units: sql`${aiUsage.units} - 1` })
      .where(
        and(
          eq(aiUsage.storeId, storeId),
          eq(aiUsage.feature, feature),
          eq(aiUsage.period, period),
          gt(aiUsage.units, 0),
        ),
      )
  },
  async addCost(storeId, feature, period, c) {
    await db
      .update(aiUsage)
      .set({
        inputTokens: sql`${aiUsage.inputTokens} + ${c.inputTokens}`,
        outputTokens: sql`${aiUsage.outputTokens} + ${c.outputTokens}`,
        costMicros: sql`${aiUsage.costMicros} + ${c.costMicros}`,
      })
      .where(
        and(eq(aiUsage.storeId, storeId), eq(aiUsage.feature, feature), eq(aiUsage.period, period)),
      )
  },
  month: (storeId, period) =>
    db
      .select({
        feature: aiUsage.feature,
        units: aiUsage.units,
        inputTokens: aiUsage.inputTokens,
        outputTokens: aiUsage.outputTokens,
        costMicros: aiUsage.costMicros,
      })
      .from(aiUsage)
      .where(and(eq(aiUsage.storeId, storeId), eq(aiUsage.period, period))),
  async totalCost(period) {
    const [row] = await db
      .select({ total: sum(aiUsage.costMicros) })
      .from(aiUsage)
      .where(eq(aiUsage.period, period))
    return Number(row?.total ?? 0)
  },
  async caps(storeId) {
    const rows = await db
      .select({ feature: aiQuotas.feature, cap: aiQuotas.monthlyCap })
      .from(aiQuotas)
      .where(eq(aiQuotas.storeId, storeId))
    return Object.fromEntries(rows.map((r) => [r.feature, r.cap]))
  },
  async setCap(storeId, feature, cap) {
    if (cap === null) {
      await db
        .delete(aiQuotas)
        .where(and(eq(aiQuotas.storeId, storeId), eq(aiQuotas.feature, feature)))
      return
    }
    await db
      .insert(aiQuotas)
      .values({ storeId, feature, monthlyCap: cap })
      .onConflictDoUpdate({
        target: [aiQuotas.storeId, aiQuotas.feature],
        set: { monthlyCap: cap },
      })
  },
})
