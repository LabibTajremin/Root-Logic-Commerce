import type { Metadata } from 'next'
import { expenseCategories } from '@/modules/expenses'
import { ActionForm } from '@/ui/action-form'
import { Badge, Card } from '@/ui/primitives'
import { adminContext } from '../context'
import { addExpense, removeExpense } from './actions'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Expenses' }

const field = 'min-h-11 rounded-control border border-line bg-surface px-3 font-normal'

/** G1: running costs; the dashboard turns gross profit into net profit with them. */
export default async function ExpensesPage() {
  const { t, expenses, store, money } = await adminContext('settings.manage')
  const today = expenses.today()
  const [list, month] = await Promise.all([expenses.list(store.id), expenses.thisMonth(store.id)])
  const monthTotal = [...month.values()].reduce((a, b) => a + b, 0)
  return (
    <>
      <PageTitle id="expenses" />
      <p className="text-sm text-muted">{t('expenses.help')}</p>
      <Card className="flex flex-col gap-2">
        <h2 className="font-semibold">{t('expenses.thisMonth', { total: money(monthTotal) })}</h2>
        <ul className="flex flex-wrap gap-3 text-sm" data-testid="by-category">
          {[...month].map(([c, n]) => (
            <li key={c}>
              {t(`expenses.cat.${c}`)}: <strong>{money(n)}</strong>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <ActionForm
          action={addExpense}
          saved={t('common.saved')}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2"
        >
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            {t('expenses.category')}
            <select name="category" className={field}>
              {expenseCategories.map((c) => (
                <option key={c} value={c}>
                  {t(`expenses.cat.${c}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            {t('expenses.amount')}
            <input name="amount" type="number" min="1" step="0.01" required className={field} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            {t('expenses.date')}
            <input name="spentOn" type="date" required defaultValue={today} className={field} />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            {t('expenses.note')}
            <input name="note" maxLength={200} className={field} />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="recurring" className="size-5" />
            {t('expenses.recurring')}
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            {t('expenses.receipt')}
            <input name="receipt" type="file" accept="image/*" />
          </label>
          <button className="min-h-11 w-fit rounded-control bg-button px-4 font-semibold text-button-text">
            {t('expenses.add')}
          </button>
        </ActionForm>
      </Card>
      {list.length === 0 ? (
        <Card>
          <p className="text-muted">{t('expenses.empty')}</p>
        </Card>
      ) : (
        <ul className="flex flex-col gap-2" data-testid="expenses">
          {list.map((e) => (
            <li
              key={e.id}
              className="flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface p-3 text-sm"
            >
              <span className="flex-1">
                <strong>{money(e.amount)}</strong> · {t(`expenses.cat.${e.category}`)} · {e.spentOn}
                {e.note && <span className="block text-muted">{e.note}</span>}
              </span>
              {e.recurring && <Badge tone="accent">{t('expenses.monthly')}</Badge>}
              {e.receiptId && (
                <a href={`/api/media/${e.receiptId}/1024`} className="underline">
                  {t('expenses.seeReceipt')}
                </a>
              )}
              <ActionForm action={removeExpense} saved={t('common.saved')}>
                <input type="hidden" name="id" value={e.id} />
                <button className="min-h-11 rounded-control border border-line px-3 font-semibold">
                  {t('common.remove')}
                </button>
              </ActionForm>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
