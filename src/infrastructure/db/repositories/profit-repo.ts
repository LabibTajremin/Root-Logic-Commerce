import { and, desc, eq } from 'drizzle-orm'
import type { ProfitRepo } from '@/modules/profit'
import type { Db } from '../client'
import { profitCalcs } from '../schema'

export const createProfitRepo = (db: Db): ProfitRepo => ({
  async add(storeId, input) {
    const [row] = await db
      .insert(profitCalcs)
      .values({ storeId, input })
      .returning({ id: profitCalcs.id })
    return row!.id
  },
  list: (storeId) =>
    db
      .select({ id: profitCalcs.id, input: profitCalcs.input, createdAt: profitCalcs.createdAt })
      .from(profitCalcs)
      .where(eq(profitCalcs.storeId, storeId))
      .orderBy(desc(profitCalcs.createdAt))
      .limit(50),
  async remove(storeId, id) {
    await db
      .delete(profitCalcs)
      .where(and(eq(profitCalcs.storeId, storeId), eq(profitCalcs.id, id)))
  },
})
