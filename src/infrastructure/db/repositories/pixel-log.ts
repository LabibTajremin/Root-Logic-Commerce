import { and, desc, eq, gte, sql } from 'drizzle-orm'
import type { PixelLog } from '@/modules/tracking'
import type { Db } from '../client'
import { pixelEvents } from '../schema'

const day = sql<string>`to_char(${pixelEvents.createdAt} at time zone 'Asia/Dhaka', 'YYYY-MM-DD')`

export const createPixelLog = (db: Db): PixelLog => ({
  async record(storeId, r) {
    await db.insert(pixelEvents).values({ storeId, ...r })
  },
  report: (storeId, since) =>
    db
      .select({
        day,
        platform: pixelEvents.platform,
        event: pixelEvents.event,
        sent: sql<number>`(count(*) filter (where ${pixelEvents.ok}))::int`,
        failed: sql<number>`(count(*) filter (where not ${pixelEvents.ok}))::int`,
      })
      .from(pixelEvents)
      .where(and(eq(pixelEvents.storeId, storeId), gte(pixelEvents.createdAt, since)))
      .groupBy(day, pixelEvents.platform, pixelEvents.event)
      .orderBy(desc(day), pixelEvents.platform),
  errors: async (storeId, limit) =>
    (
      await db
        .select({
          platform: pixelEvents.platform,
          event: pixelEvents.event,
          error: pixelEvents.error,
          at: pixelEvents.createdAt,
        })
        .from(pixelEvents)
        .where(and(eq(pixelEvents.storeId, storeId), eq(pixelEvents.ok, false)))
        .orderBy(desc(pixelEvents.createdAt))
        .limit(limit)
    ).map((e) => ({ ...e, error: e.error! })),
})
