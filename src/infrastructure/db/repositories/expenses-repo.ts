import { and, desc, eq } from 'drizzle-orm'
import type { ExpensesRepo } from '@/modules/expenses'
import type { Db } from '../client'
import { expenses } from '../schema'

export const createExpensesRepo = (db: Db): ExpensesRepo => ({
  async add(storeId, e) {
    const [row] = await db
      .insert(expenses)
      .values({ storeId, ...e })
      .returning({ id: expenses.id })
    return row!.id
  },
  list: (storeId) =>
    db
      .select({
        id: expenses.id,
        category: expenses.category,
        amount: expenses.amount,
        spentOn: expenses.spentOn,
        note: expenses.note,
        recurring: expenses.recurring,
        receiptId: expenses.receiptId,
      })
      .from(expenses)
      .where(eq(expenses.storeId, storeId))
      .orderBy(desc(expenses.spentOn), desc(expenses.createdAt)),
  async remove(storeId, id) {
    const rows = await db
      .delete(expenses)
      .where(and(eq(expenses.storeId, storeId), eq(expenses.id, id)))
      .returning({ id: expenses.id })
    return rows.length > 0
  },
})
