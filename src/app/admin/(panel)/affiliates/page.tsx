import type { Metadata } from 'next'
import { ActionForm } from '@/ui/action-form'
import { Card } from '@/ui/primitives'
import { origin } from '@/app/(storefront)/origin'
import { adminContext } from '../context'
import { Locked } from '../locked'
import { addAffiliate, payAffiliate } from './actions'
import { HintedField } from '../field-hint'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Affiliates' }

const field = 'min-h-11 rounded-control border border-line bg-surface px-3 font-normal'
const label = 'flex flex-col gap-1 text-sm font-semibold'

/** H9: affiliates, their links, what they have earned and payouts. */
export default async function AffiliatesPage() {
  const [{ t, affiliates, features, store, money }, base] = await Promise.all([
    adminContext('settings.manage'),
    origin(),
  ])
  if (!(await features.isOn(store.id, 'affiliates')))
    return <Locked title={t('aff.title')} text={t('aff.locked')} t={t} />
  const list = await affiliates.list(store.id)
  return (
    <>
      <PageTitle id="aff" />
      <p className="text-sm text-muted">{t('aff.help')}</p>
      <Card>
        <ActionForm
          action={addAffiliate}
          saved={t('common.saved')}
          className="flex flex-wrap items-end gap-3"
        >
          <HintedField
            id="affiliates-name"
            help="affiliates.name"
            label={t('aff.name')}
            className={label}
          >
            <input id="affiliates-name" name="name" required maxLength={120} className={field} />
          </HintedField>
          <HintedField
            id="affiliates-phone"
            help="affiliates.phone"
            label={t('aff.phone')}
            className={label}
          >
            <input id="affiliates-phone" name="phone" maxLength={20} className={field} />
          </HintedField>
          <HintedField
            id="affiliates-commissionPct"
            help="affiliates.commissionPct"
            label={t('aff.pct')}
            className={label}
          >
            <input
              id="affiliates-commissionPct"
              type="number"
              name="commissionPct"
              min={0}
              max={90}
              step="any"
              required
              className={field}
            />
          </HintedField>
          <button className="min-h-11 rounded-control bg-button px-4 font-semibold text-button-text">
            {t('aff.add')}
          </button>
        </ActionForm>
      </Card>
      <Card>
        <ul className="peer flex flex-col gap-3" data-testid="affiliates">
          {list.map((a) => (
            <li key={a.id} className="flex flex-col gap-1 border-b border-line pb-3 text-sm">
              <p className="flex flex-wrap justify-between gap-2">
                <span className="font-semibold">
                  {a.name} <span className="font-normal text-muted">{a.phone}</span>
                </span>
                <span>{t('aff.rate', { pct: a.commissionPct })}</span>
              </p>
              <code className="break-all text-xs">{`${base}/?ref=${a.code}`}</code>
              <p>
                {t('aff.stats', {
                  orders: a.orders,
                  pending: money(a.pending),
                  approved: money(a.approved),
                  paid: money(a.paid),
                })}
              </p>
              {a.approved > 0 && (
                <ActionForm action={payAffiliate}>
                  <input type="hidden" name="id" value={a.id} />
                  <button
                    aria-label={`${t('aff.pay')}: ${a.name}`}
                    className="min-h-11 rounded-control border border-line px-3 font-semibold"
                  >
                    {t('aff.pay')}
                  </button>
                </ActionForm>
              )}
            </li>
          ))}
        </ul>
        <p className="hidden text-sm text-muted peer-empty:block">{t('aff.none')}</p>
      </Card>
    </>
  )
}
