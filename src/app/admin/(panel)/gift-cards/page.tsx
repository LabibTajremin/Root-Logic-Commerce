import type { Metadata } from 'next'
import { currentSettings } from '@/server/request'
import { ActionForm } from '@/ui/action-form'
import { Card } from '@/ui/primitives'
import { adminContext } from '../context'
import { Locked } from '../locked'
import { issueGiftCard, savePoints } from './actions'
import { FieldHint, HintedField } from '../field-hint'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Gift cards & points' }

const field = 'min-h-11 rounded-control border border-line bg-surface px-3 font-normal'
const label = 'flex flex-col gap-1 text-sm font-semibold'
const button = 'min-h-11 w-fit rounded-control bg-button px-4 font-semibold text-button-text'

/** C8 gift cards (issue, balances) and C9 reward points (earn, worth, expiry). */
export default async function GiftCardsPage() {
  const [{ t, loyalty, features, store, money }, { business, version }] = await Promise.all([
    adminContext('settings.manage'),
    currentSettings(),
  ])
  const [gift, points] = await Promise.all([
    features.isOn(store.id, 'giftCards'),
    features.isOn(store.id, 'rewardPoints'),
  ])
  if (!gift && !points)
    return <Locked title={t('loyalty.title')} text={t('loyalty.locked')} t={t} />
  const cards = gift ? await loyalty.cards(store.id) : []
  const p = business.points
  return (
    <>
      <PageTitle id="loyalty" />
      {gift && (
        <Card className="flex flex-col gap-3">
          <h2 className="font-heading text-xl">{t('loyalty.gift')}</h2>
          <p className="text-sm text-muted">{t('loyalty.giftHelp')}</p>
          <ActionForm
            action={issueGiftCard}
            saved={t('common.saved')}
            className="flex flex-wrap items-end gap-3"
          >
            <HintedField
              id="loyalty-amount"
              help="loyalty.amount"
              label={t('loyalty.amount')}
              className={label}
            >
              <input
                id="loyalty-amount"
                type="number"
                name="amount"
                min={1}
                step="any"
                required
                className={field}
              />
            </HintedField>
            <HintedField
              id="loyalty-note"
              help="loyalty.note"
              label={t('loyalty.note')}
              className={label}
            >
              <input id="loyalty-note" name="note" maxLength={120} className={field} />
            </HintedField>
            <HintedField
              id="loyalty-expiresOn"
              help="loyalty.expiresOn"
              label={t('loyalty.expires')}
              className={label}
            >
              <input id="loyalty-expiresOn" type="date" name="expiresOn" className={field} />
            </HintedField>
            <button className={button}>{t('loyalty.issue')}</button>
          </ActionForm>
          {cards.length === 0 ? (
            <p className="text-muted">{t('loyalty.noCards')}</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm" data-testid="gift-cards">
                <thead>
                  <tr className="border-b border-line text-left">
                    <th className="py-2 pr-3">{t('loyalty.code')}</th>
                    <th className="py-2 pr-3">{t('loyalty.amount')}</th>
                    <th className="py-2 pr-3">{t('loyalty.balance')}</th>
                    <th className="py-2 pr-3">{t('loyalty.expires')}</th>
                    <th className="py-2 pr-3">{t('loyalty.note')}</th>
                  </tr>
                </thead>
                <tbody>
                  {cards.map((c) => (
                    <tr key={c.id} className="border-b border-line">
                      <td className="py-2 pr-3 font-mono font-semibold">{c.code}</td>
                      <td className="py-2 pr-3">{money(c.initial)}</td>
                      <td className="py-2 pr-3">{money(c.balance)}</td>
                      <td className="py-2 pr-3">{c.expiresOn ?? '—'}</td>
                      <td className="py-2 pr-3">{c.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
      {points && (
        <Card>
          <ActionForm action={savePoints} saved={t('common.saved')}>
            {/* Remounts after each save, so the form's reset shows what was saved. */}
            <div key={version} className="flex flex-wrap items-end gap-3">
              <h2 className="w-full font-heading text-xl">{t('loyalty.points')}</h2>
              <p className="w-full text-sm text-muted">{t('loyalty.pointsHelp')}</p>
              <div className="flex items-center gap-2 text-sm">
                <input
                  id="loyalty-on"
                  type="checkbox"
                  name="on"
                  defaultChecked={p.on}
                  className="size-5"
                />
                <label htmlFor="loyalty-on">{t('loyalty.pointsOn')}</label>
                <FieldHint id="loyalty.on" anchor="loyalty-on" />
              </div>
              <HintedField
                id="loyalty-earnPer100"
                help="loyalty.earnPer100"
                label={t('loyalty.earnPer100')}
                className={label}
              >
                <input
                  id="loyalty-earnPer100"
                  type="number"
                  name="earnPer100"
                  min={0}
                  defaultValue={p.earnPer100}
                  className={field}
                />
              </HintedField>
              <HintedField
                id="loyalty-pointValue"
                help="loyalty.pointValue"
                label={t('loyalty.pointValue')}
                className={label}
              >
                <input
                  id="loyalty-pointValue"
                  type="number"
                  name="pointValue"
                  min={0.01}
                  step="any"
                  defaultValue={p.pointValue / 100}
                  className={field}
                />
              </HintedField>
              <HintedField
                id="loyalty-expiryDays"
                help="loyalty.expiryDays"
                label={t('loyalty.expiryDays')}
                className={label}
              >
                <input
                  id="loyalty-expiryDays"
                  type="number"
                  name="expiryDays"
                  min={0}
                  defaultValue={p.expiryDays}
                  className={field}
                />
              </HintedField>
              <button className={button}>{t('common.save')}</button>
            </div>
          </ActionForm>
        </Card>
      )}
    </>
  )
}
