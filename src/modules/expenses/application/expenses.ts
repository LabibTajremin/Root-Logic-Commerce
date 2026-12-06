import { DomainError, validate } from '@/modules/shared'
import {
  expenseInput,
  monthlyOccurrences,
  type ExpenseCategory,
  type ExpenseInput,
} from '../domain/expenses'

export type Expense = {
  id: string
  category: ExpenseCategory
  amount: number
  spentOn: string
  note: string
  recurring: boolean
  receiptId: string | null
}

export type ExpensesRepo = {
  add(storeId: string, e: Omit<Expense, 'id'>): Promise<string>
  list(storeId: string): Promise<Expense[]>
  remove(storeId: string, id: string): Promise<boolean>
}

/** G1 expenses; the dashboard subtracts them from gross profit for its range. */
export const createExpenses = ({
  repo,
  now = () => new Date(),
}: {
  repo: ExpensesRepo
  now?: () => Date
}) => ({
  /** Today in Bangladesh time (UTC+6), e.g. "2026-11-28". */
  today: () => new Date(now().getTime() + 6 * 3_600_000).toISOString().slice(0, 10),
  add: async (storeId: string, input: ExpenseInput) =>
    repo.add(storeId, validate(expenseInput, input)),
  list: (storeId: string) => repo.list(storeId),
  async remove(storeId: string, id: string) {
    if (!(await repo.remove(storeId, id))) throw new DomainError('expense.not_found')
  },
  /** Spent per category between two dates (inclusive); monthly ones count each time they fall due. */
  async byCategory(storeId: string, from: string, to: string) {
    const out = new Map<ExpenseCategory, number>()
    for (const e of await repo.list(storeId)) {
      const times = e.recurring
        ? monthlyOccurrences(e.spentOn, from, to)
        : Number(e.spentOn >= from && e.spentOn <= to)
      out.set(e.category, (out.get(e.category) ?? 0) + e.amount * times)
    }
    return out
  },
  /** This month so far, per category (the expenses page). */
  async thisMonth(storeId: string) {
    const today = this.today()
    return this.byCategory(storeId, `${today.slice(0, 8)}01`, today)
  },
  /** The dashboard's figure for its range. */
  async total(storeId: string, from: string, to: string) {
    return [...(await this.byCategory(storeId, from, to)).values()].reduce((a, b) => a + b, 0)
  },
})

export type Expenses = ReturnType<typeof createExpenses>
