import { and, asc, eq } from 'drizzle-orm'
import type { KnowledgeRepo } from '@/modules/ai'
import type { Db } from '../client'
import { aiKnowledgeDocs } from '../schema'

const mine = (storeId: string, id: string) =>
  and(eq(aiKnowledgeDocs.storeId, storeId), eq(aiKnowledgeDocs.id, id))

export const createKnowledgeRepo = (db: Db): KnowledgeRepo => ({
  list: (storeId) =>
    db
      .select({
        id: aiKnowledgeDocs.id,
        title: aiKnowledgeDocs.title,
        text: aiKnowledgeDocs.text,
        enabled: aiKnowledgeDocs.enabled,
        createdAt: aiKnowledgeDocs.createdAt,
      })
      .from(aiKnowledgeDocs)
      .where(eq(aiKnowledgeDocs.storeId, storeId))
      .orderBy(asc(aiKnowledgeDocs.createdAt)),
  async add(storeId, d) {
    const [row] = await db
      .insert(aiKnowledgeDocs)
      .values({ storeId, ...d })
      .returning({ id: aiKnowledgeDocs.id })
    return row!.id
  },
  async setEnabled(storeId, id, enabled) {
    await db.update(aiKnowledgeDocs).set({ enabled }).where(mine(storeId, id))
  },
  async remove(storeId, id) {
    await db.delete(aiKnowledgeDocs).where(mine(storeId, id))
  },
})
