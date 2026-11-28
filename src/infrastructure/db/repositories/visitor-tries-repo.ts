import { and, eq, gt, sql } from 'drizzle-orm'
import type { VisitorTriesRepo } from '@/modules/ai'
import type { Db } from '../client'
import { aiVisitorTries } from '../schema'

export const createVisitorTriesRepo = (db: Db): VisitorTriesRepo => ({
  async take(storeId, visitor, day, cap) {
    // One statement, so parallel tries from one visitor never pass the cap.
    const rows = await db
      .insert(aiVisitorTries)
      .values({ storeId, visitor, day, tries: 1 })
      .onConflictDoUpdate({
        target: [aiVisitorTries.storeId, aiVisitorTries.visitor, aiVisitorTries.day],
        set: { tries: sql`${aiVisitorTries.tries} + 1` },
        setWhere: sql`${aiVisitorTries.tries} < ${cap}`,
      })
      .returning({ tries: aiVisitorTries.tries })
    return rows.length > 0
  },
  async give(storeId, visitor, day) {
    await db
      .update(aiVisitorTries)
      .set({ tries: sql`${aiVisitorTries.tries} - 1` })
      .where(
        and(
          eq(aiVisitorTries.storeId, storeId),
          eq(aiVisitorTries.visitor, visitor),
          eq(aiVisitorTries.day, day),
          gt(aiVisitorTries.tries, 0),
        ),
      )
  },
})
