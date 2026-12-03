import type { Metadata } from 'next'
import { paymentProviders } from '@/modules/payments'
import { currentSettings } from '@/server/request'
import { ActionForm } from '@/ui/action-form'
import { Card } from '@/ui/primitives'
import { adminContext } from '../context'
import { Locked } from '../locked'
import { savePayments } from './actions'
import { keyFields } from './fields'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Online payment' }

const field = 'min-h-11 rounded-control border border-line bg-surface px-3 font-normal'
const label = 'flex flex-col gap-1 text-sm font-semibold'

/** C11: bKash, Nagad or SSLCommerz — everything online, the shopper's choice, or an advance. */
export default async function PaymentsPage() {
  const [{ t, features, store }, { business, version }] = await Promise.all([
    adminContext('settings.manage'),
    currentSettings(),
  ])
  if (!(await features.isOn(store.id, 'onlinePayments')))
    return <Locked title={t('payments.title')} text={t('payments.locked')} t={t} />
  const s = business.payments
  return (
    <>
      <PageTitle id="payments" />
      <p className="text-sm text-muted">{t('payments.help')}</p>
      <ActionForm action={savePayments} saved={t('common.saved')} className="flex flex-col gap-5">
        {/* Remounts after each save, so the form's reset shows what was saved. */}
        <div key={version} className="flex flex-col gap-5">
          <Card className="flex flex-col gap-3">
            <label className={label}>
              {t('payments.provider')}
              <select name="provider" defaultValue={s.provider} className={field}>
                <option value="none">{t('payments.none')}</option>
                {paymentProviders.map((p) => (
                  <option key={p} value={p}>
                    {t(`payments.p.${p}`)}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-semibold">{t('payments.mode')}</legend>
              {(['choice', 'full', 'advance'] as const).map((m) => (
                <label key={m} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name="mode"
                    value={m}
                    defaultChecked={s.mode === m}
                    className="size-5"
                  />
                  {t(`payments.mode.${m}`)}
                </label>
              ))}
            </fieldset>
            <div className="flex flex-wrap items-end gap-3">
              <label className={label}>
                {t('payments.advance')}
                <select name="advance" defaultValue={s.advance} className={field}>
                  <option value="delivery">{t('payments.advance.delivery')}</option>
                  <option value="fixed">{t('payments.advance.fixed')}</option>
                </select>
              </label>
              <label className={label}>
                {t('payments.fixedAmount')}
                <input
                  type="number"
                  name="fixedAmount"
                  min={0}
                  step="any"
                  defaultValue={s.fixedAmount / 100}
                  className={field}
                />
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="sandbox" defaultChecked={s.sandbox} className="size-5" />
              {t('payments.sandbox')}
            </label>
          </Card>
          {paymentProviders.map((p) => (
            <Card key={p} className="flex flex-col gap-3">
              <h2 className="font-heading text-xl">{t(`payments.p.${p}`)}</h2>
              <p className="text-sm text-muted" data-testid={`keys-${p}`}>
                {s.keys[p] ? t('payments.keysSaved') : t('payments.keysNone')}
              </p>
              {keyFields[p].map((k) => (
                <label key={k} className={label}>
                  {t(`payments.key.${k}`)}
                  {k.endsWith('Key') && p === 'nagad' ? (
                    <textarea
                      name={`${p}.${k}`}
                      rows={3}
                      autoComplete="off"
                      className={`${field} py-2`}
                    />
                  ) : (
                    <input
                      name={`${p}.${k}`}
                      type="password"
                      autoComplete="off"
                      className={field}
                    />
                  )}
                </label>
              ))}
            </Card>
          ))}
        </div>
        <button className="min-h-11 w-fit rounded-control bg-button px-4 font-semibold text-button-text">
          {t('common.save')}
        </button>
      </ActionForm>
    </>
  )
}
