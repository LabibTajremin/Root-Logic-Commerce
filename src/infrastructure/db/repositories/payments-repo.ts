import { and, desc, eq, sql } from 'drizzle-orm'
import type { PaymentsRepo } from '@/modules/payments'
import type { Db } from '../client'
import { customers, orders, payments } from '../schema'

const attempt = {
  id: payments.id,
  orderId: payments.orderId,
  orderNo: orders.orderNo,
  provider: payments.provider,
  amount: payments.amount,
  status: payments.status,
}

export const createPaymentsRepo = (db: Db): PaymentsRepo => ({
  async setDue(storeId, orderId, amount, provider) {
    await db
      .update(orders)
      .set({ payOnline: amount, paymentMethod: provider })
      .where(and(eq(orders.storeId, storeId), eq(orders.id, orderId)))
  },
  async addAttempt(storeId, a) {
    await db.insert(payments).values({ storeId, ...a })
  },
  async attempt(storeId, ref) {
    const [a] = await db
      .select(attempt)
      .from(payments)
      .innerJoin(orders, eq(orders.id, payments.orderId))
      .where(and(eq(payments.storeId, storeId), eq(payments.ref, ref)))
    return a ?? null
  },
  async credit(storeId, orderId, amount, ref) {
    await db
      .update(orders)
      .set({
        paidAmount: sql`${orders.paidAmount} + ${amount}`,
        paymentRef: sql`coalesce(${orders.paymentRef}, ${ref})`,
        paymentStatus: sql`case when ${orders.paidAmount} + ${amount} >= ${orders.total} then 'paid'::payment_status else ${orders.paymentStatus} end`,
      })
      .where(and(eq(orders.storeId, storeId), eq(orders.id, orderId)))
  },
  async fail(storeId, ref) {
    await db
      .update(payments)
      .set({ status: 'failed' })
      .where(
        and(eq(payments.storeId, storeId), eq(payments.ref, ref), eq(payments.status, 'started')),
      )
  },
  settle: (storeId, ref, providerRef) =>
    db.transaction(async (tx) => {
      const [p] = await tx
        .update(payments)
        .set({ status: 'paid', providerRef })
        .where(
          and(eq(payments.storeId, storeId), eq(payments.ref, ref), eq(payments.status, 'started')),
        )
        .returning({ orderId: payments.orderId, amount: payments.amount })
      if (!p) return false
      await tx
        .update(orders)
        .set({
          paidAmount: sql`${orders.paidAmount} + ${p.amount}`,
          paymentRef: providerRef,
          paymentStatus: sql`case when ${orders.paidAmount} + ${p.amount} >= ${orders.total} then 'paid'::payment_status else ${orders.paymentStatus} end`,
        })
        .where(eq(orders.id, p.orderId))
      return true
    }),
  async payable(storeId, orderNo) {
    const [o] = await db
      .select({
        id: orders.id,
        orderNo: orders.orderNo,
        total: orders.total,
        deliveryCharge: orders.deliveryCharge,
        paidAmount: orders.paidAmount,
        payOnline: orders.payOnline,
        shipName: orders.shipName,
        shipPhone: orders.shipPhone,
        customerEmail: customers.email,
      })
      .from(orders)
      .innerJoin(customers, eq(customers.id, orders.customerId))
      .where(and(eq(orders.storeId, storeId), eq(orders.orderNo, orderNo)))
    return o ?? null
  },
  attempts: (storeId, orderId) =>
    db
      .select({ ...attempt, providerRef: payments.providerRef, createdAt: payments.createdAt })
      .from(payments)
      .innerJoin(orders, eq(orders.id, payments.orderId))
      .where(and(eq(payments.storeId, storeId), eq(payments.orderId, orderId)))
      .orderBy(desc(payments.createdAt)),
})
