import { eq } from 'drizzle-orm'
import type { GuidesRepo } from '@/modules/guides'
import type { Db } from '../client'
import { helpVideos } from '../schema'

export const createGuidesRepo = (db: Db): GuidesRepo => ({
  list: () => db.select({ topic: helpVideos.topic, url: helpVideos.url }).from(helpVideos),
  async set(topic, url) {
    await db
      .insert(helpVideos)
      .values({ topic, url })
      .onConflictDoUpdate({ target: helpVideos.topic, set: { url, updatedAt: new Date() } })
  },
  async remove(topic) {
    await db.delete(helpVideos).where(eq(helpVideos.topic, topic))
  },
})
