import { and, desc, eq, isNull, sql } from 'drizzle-orm'
import type { AlertsRepo } from '@/modules/stock-alerts'
import type { Db } from '../client'
import { products, stockAlerts } from '../schema'

export const createAlertsRepo = (db: Db): AlertsRepo => ({
  async add(storeId, productId, phone) {
    const done = await db
      .insert(stockAlerts)
      .values({ storeId, productId, phone })
      .onConflictDoNothing()
      .returning({ id: stockAlerts.id })
    return done.length > 0
  },
  due: () =>
    db
      .select({
        id: stockAlerts.id,
        storeId: stockAlerts.storeId,
        phone: stockAlerts.phone,
        product: products.name,
        slug: products.slug,
      })
      .from(stockAlerts)
      .innerJoin(products, eq(products.id, stockAlerts.productId))
      .where(
        and(isNull(stockAlerts.sentAt), sql`${products.stock} > 0`, eq(products.status, 'active')),
      ),
  async markSent(id) {
    await db
      .update(stockAlerts)
      .set({ sentAt: sql`now()` })
      .where(eq(stockAlerts.id, id))
  },
  waiting: (storeId) =>
    db
      .select({
        productId: products.id,
        name: products.name,
        waiting: sql<number>`(count(*) filter (where ${stockAlerts.sentAt} is null))::int`,
        sent: sql<number>`(count(*) filter (where ${stockAlerts.sentAt} is not null))::int`,
      })
      .from(stockAlerts)
      .innerJoin(products, eq(products.id, stockAlerts.productId))
      .where(eq(stockAlerts.storeId, storeId))
      .groupBy(products.id, products.name)
      .orderBy(desc(sql`count(*) filter (where ${stockAlerts.sentAt} is null)`), products.name),
})
