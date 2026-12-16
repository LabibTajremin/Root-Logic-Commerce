import type { Metadata } from 'next'
import { currentSettings } from '@/server/request'
import { ActionForm } from '@/ui/action-form'
import { Card } from '@/ui/primitives'
import { adminContext } from '../context'
import { Locked } from '../locked'
import { saveReorderRule, saveReviewRequests } from './actions'
import { FieldHint, HintedField } from '../field-hint'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Reminders' }

const field = 'min-h-11 w-24 rounded-control border border-line bg-surface px-3 font-normal'
const small = 'min-h-11 rounded-control border border-line px-3 text-sm font-semibold'

/** H7 re-order reminders per product with their numbers; H8 review requests after delivery. */
export default async function RemindersPage() {
  const [{ t, marketing, catalog, features, store }, { business }] = await Promise.all([
    adminContext('settings.manage'),
    currentSettings(),
  ])
  const [reorder, review] = await Promise.all([
    features.isOn(store.id, 'reorderReminders'),
    features.isOn(store.id, 'reviewRequests'),
  ])
  if (!reorder && !review)
    return <Locked title={t('reminders.title')} text={t('reminders.locked')} t={t} />
  const [products, rules, stats] = await Promise.all([
    catalog.listProducts(store.id),
    marketing.rules(store.id),
    marketing.reorderStats(store.id),
  ])
  const days = new Map(rules.map((r) => [r.productId, r.days]))
  const r = business.reviewRequests
  return (
    <>
      <PageTitle id="reminders" />
      {reorder && (
        <Card className="flex flex-col gap-3">
          <h2 className="font-heading text-xl">{t('reminders.reorder')}</h2>
          <p className="text-sm text-muted">{t('reminders.reorderHelp')}</p>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5" data-testid="reorder-stats">
            {(['runningOut', 'soon', 'sent', 'opened', 'reordered'] as const).map((k) => (
              <div key={k} className="flex flex-col gap-1 rounded-card border border-line p-3">
                <dt className="text-xs text-muted">{t(`reminders.stat.${k}`)}</dt>
                <dd className="text-lg font-semibold">{stats[k]}</dd>
              </div>
            ))}
          </dl>
          <ul className="flex flex-col gap-2">
            {products.map((p) => (
              <li key={p.id}>
                <ActionForm
                  action={saveReorderRule}
                  saved={t('common.saved')}
                  className="flex flex-wrap items-center gap-2"
                >
                  <input type="hidden" name="productId" value={p.id} />
                  <span className="min-w-40 flex-1 text-sm font-semibold">{p.name}</span>
                  <input
                    type="number"
                    name="days"
                    min={1}
                    max={365}
                    aria-label={`${t('reminders.days')}: ${p.name}`}
                    defaultValue={days.get(p.id)}
                    className={field}
                  />
                  <button className={small}>{t('common.save')}</button>
                </ActionForm>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {review && (
        <Card>
          <ActionForm
            action={saveReviewRequests}
            saved={t('common.saved')}
            className="flex flex-wrap items-end gap-3"
          >
            <h2 className="w-full font-heading text-xl">{t('reminders.review')}</h2>
            <div className="flex items-center gap-2 text-sm">
              <input
                id="reminders-on"
                type="checkbox"
                name="on"
                defaultChecked={r.on}
                className="size-5"
              />
              <label htmlFor="reminders-on">{t('reminders.reviewOn')}</label>
              <FieldHint id="reminders.reviewOn" anchor="reminders-on" />
            </div>
            <HintedField
              id="reminders-days"
              help="reminders.reviewDays"
              label={t('reminders.reviewDays')}
              className="flex flex-col gap-1 text-sm font-semibold"
            >
              <input
                id="reminders-days"
                type="number"
                name="days"
                min={1}
                max={60}
                defaultValue={r.days}
                className={field}
              />
            </HintedField>
            <button className={small}>{t('common.save')}</button>
          </ActionForm>
        </Card>
      )}
    </>
  )
}
