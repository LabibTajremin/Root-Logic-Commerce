import { and, desc, eq, inArray, sql } from 'drizzle-orm'
import { averageCost, type PurchasesRepo } from '@/modules/purchases'
import type { Db } from '../client'
import { products, purchaseLines, purchaseOrders, supplierPayments, suppliers } from '../schema'
import { applyStock } from './stock-repo'

export const createPurchasesRepo = (db: Db): PurchasesRepo => ({
  async addSupplier(storeId, s) {
    const [row] = await db
      .insert(suppliers)
      .values({ storeId, ...s })
      .returning({ id: suppliers.id })
    return row!.id
  },
  suppliers: (storeId) =>
    db
      .select({
        id: suppliers.id,
        name: suppliers.name,
        phone: suppliers.phone,
        note: suppliers.note,
        // Spelled out: Drizzle drops table names in a single-table select's subqueries.
        due: sql<number>`${sql.raw(
          `(coalesce((select sum(po.total) from purchase_orders po where po.supplier_id = "suppliers"."id" and po.status = 'received'), 0) - coalesce((select sum(sp.amount) from supplier_payments sp where sp.supplier_id = "suppliers"."id"), 0))::int`,
        )}`,
      })
      .from(suppliers)
      .where(eq(suppliers.storeId, storeId))
      .orderBy(suppliers.name),
  async isSupplier(storeId, id) {
    const [s] = await db
      .select({ id: suppliers.id })
      .from(suppliers)
      .where(and(eq(suppliers.storeId, storeId), eq(suppliers.id, id)))
    return !!s
  },
  stockable: async (storeId, ids) =>
    (
      await db
        .select({ id: products.id })
        .from(products)
        .where(
          and(
            eq(products.storeId, storeId),
            inArray(products.id, ids),
            sql`jsonb_array_length(${products.options}) = 0`,
          ),
        )
    ).map((p) => p.id),
  create: (storeId, p) =>
    db.transaction(async (tx) => {
      // Two at once: the unique (store, no) index refuses the second, which is then retried.
      const [last] = await tx
        .select({ no: sql<number>`coalesce(max(${purchaseOrders.no}), 0)::int` })
        .from(purchaseOrders)
        .where(eq(purchaseOrders.storeId, storeId))
      const no = last!.no + 1
      const [po] = await tx
        .insert(purchaseOrders)
        .values({ storeId, no, supplierId: p.supplierId, note: p.note, total: p.total })
        .returning({ id: purchaseOrders.id })
      await tx
        .insert(purchaseLines)
        .values(p.lines.map((l) => ({ storeId, purchaseId: po!.id, ...l })))
      return no
    }),
  async list(storeId) {
    const pos = await db
      .select({
        id: purchaseOrders.id,
        no: purchaseOrders.no,
        supplier: suppliers.name,
        status: purchaseOrders.status,
        total: purchaseOrders.total,
        note: purchaseOrders.note,
        createdAt: purchaseOrders.createdAt,
      })
      .from(purchaseOrders)
      .innerJoin(suppliers, eq(suppliers.id, purchaseOrders.supplierId))
      .where(eq(purchaseOrders.storeId, storeId))
      .orderBy(desc(purchaseOrders.no))
    const lines = await db
      .select({
        purchaseId: purchaseLines.purchaseId,
        product: products.name,
        quantity: purchaseLines.quantity,
        unitCost: purchaseLines.unitCost,
      })
      .from(purchaseLines)
      .innerJoin(products, eq(products.id, purchaseLines.productId))
      .where(eq(purchaseLines.storeId, storeId))
      .orderBy(products.name, desc(purchaseLines.quantity))
    return pos.map((p) => ({
      ...p,
      lines: lines.filter((l) => l.purchaseId === p.id).map(({ purchaseId: _, ...l }) => l),
    }))
  },
  receive: (storeId, id, actorId) =>
    db.transaction(async (tx) => {
      const [po] = await tx
        .update(purchaseOrders)
        .set({ status: 'received', receivedAt: new Date() })
        .where(
          and(
            eq(purchaseOrders.storeId, storeId),
            eq(purchaseOrders.id, id),
            eq(purchaseOrders.status, 'ordered'),
          ),
        )
        .returning({ no: purchaseOrders.no })
      if (!po) return false
      const lines = await tx.select().from(purchaseLines).where(eq(purchaseLines.purchaseId, id))
      for (const l of lines) {
        const [p] = await tx
          .select({ stock: products.stock, cost: products.costPrice })
          .from(products)
          .where(eq(products.id, l.productId))
          .for('update')
        await tx
          .update(products)
          .set({ costPrice: averageCost(p!.stock, p!.cost, l.quantity, l.unitCost) })
          .where(eq(products.id, l.productId))
        await applyStock(tx, storeId, [{ productId: l.productId, quantity: l.quantity }], 1, {
          reason: 'purchase',
          note: `PO #${po.no}`,
          actorId,
        })
      }
      return true
    }),
  async cancel(storeId, id) {
    const done = await db
      .update(purchaseOrders)
      .set({ status: 'cancelled' })
      .where(
        and(
          eq(purchaseOrders.storeId, storeId),
          eq(purchaseOrders.id, id),
          eq(purchaseOrders.status, 'ordered'),
        ),
      )
      .returning({ id: purchaseOrders.id })
    return done.length > 0
  },
  async pay(storeId, p) {
    await db.insert(supplierPayments).values({ storeId, ...p })
  },
})
