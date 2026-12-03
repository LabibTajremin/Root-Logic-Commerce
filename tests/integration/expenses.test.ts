import { describe, expect, it } from 'vitest'
import { createExpenses } from '@/modules/expenses'
import { createExpensesRepo } from '@/infrastructure/db/repositories/expenses-repo'
import { createTestDb } from '../fixtures/db'
import { seedStore } from '../fixtures/store'

describe('expenses (G1)', () => {
  it('adds one-off and monthly costs and totals them for a range', async () => {
    const db = await createTestDb()
    const [store, other] = [await seedStore(db), await seedStore(db, 'other')]
    const ex = createExpenses({
      repo: createExpensesRepo(db),
      now: () => new Date('2026-11-20T10:00:00Z'),
    })
    expect(ex.today()).toBe('2026-11-20')
    // Without a clock it uses the real one.
    expect(createExpenses({ repo: createExpensesRepo(db) }).today()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    await ex.add(store, {
      category: 'ads',
      amount: 50000,
      spentOn: '2026-11-03',
      note: 'Facebook boost',
    })
    await ex.add(store, {
      category: 'rent',
      amount: 1000000,
      spentOn: '2026-09-01',
      recurring: true,
    })
    await ex.add(store, { category: 'ads', amount: 20000, spentOn: '2026-10-15' })
    await ex.add(other, { category: 'ads', amount: 99, spentOn: '2026-11-03' })
    await expect(
      ex.add(store, { category: 'ads', amount: 0, spentOn: '2026-11-03' }),
    ).rejects.toThrow()
    expect(await ex.total(store, '2026-11-01', '2026-11-30')).toBe(1050000)
    expect(await ex.total(store, '2026-09-01', '2026-11-30')).toBe(3070000)
    expect([...(await ex.thisMonth(store))]).toEqual([
      ['ads', 50000],
      ['rent', 1000000],
    ])
    const list = await ex.list(store)
    expect(list.map((e) => e.spentOn)).toEqual(['2026-11-03', '2026-10-15', '2026-09-01'])
    expect(list[0]).toMatchObject({ note: 'Facebook boost', recurring: false, receiptId: null })
    await ex.remove(store, list[0]!.id)
    await expect(ex.remove(store, list[0]!.id)).rejects.toThrow('expense.not_found')
    await expect(ex.remove(other, list[1]!.id)).rejects.toThrow('expense.not_found')
    expect(await ex.list(store)).toHaveLength(2)
  })
})
