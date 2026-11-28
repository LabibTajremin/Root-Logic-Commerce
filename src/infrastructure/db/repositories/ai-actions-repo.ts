import { and, eq } from 'drizzle-orm'
import type { AiActionsRepo } from '@/modules/ai'
import type { Db } from '../client'
import { aiActions } from '../schema'

const pending = (storeId: string, id: string) =>
  and(eq(aiActions.storeId, storeId), eq(aiActions.id, id), eq(aiActions.status, 'pending'))

export const createAiActionsRepo = (db: Db): AiActionsRepo => ({
  async add(storeId, a) {
    const [row] = await db
      .insert(aiActions)
      .values({ storeId, ...a })
      .returning({ id: aiActions.id })
    return row!.id
  },
  async claim(storeId, id) {
    const [row] = await db
      .update(aiActions)
      .set({ status: 'done', doneAt: new Date() })
      .where(pending(storeId, id))
      .returning({ payload: aiActions.payload })
    return row ?? null
  },
  async release(storeId, id) {
    await db
      .update(aiActions)
      .set({ status: 'pending', doneAt: null })
      .where(and(eq(aiActions.storeId, storeId), eq(aiActions.id, id)))
  },
  async cancel(storeId, id) {
    await db.update(aiActions).set({ status: 'cancelled' }).where(pending(storeId, id))
  },
})
