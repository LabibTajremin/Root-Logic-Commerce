import type { Metadata } from 'next'
import { blockKinds } from '@/modules/fraud'
import { currentSettings } from '@/server/request'
import { ActionForm } from '@/ui/action-form'
import { Card, LockBadge } from '@/ui/primitives'
import { adminContext } from '../context'
import { FieldHint, HintedField } from '../field-hint'
import { saveBusiness } from '../settings-actions'
import { addBlock, removeBlock } from './actions'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Order guard' }

const field = 'min-h-11 rounded-control border border-line bg-surface px-3 font-normal'
const when = (d: Date) => d.toLocaleString('en-GB', { timeZone: 'Asia/Dhaka' })

/** D1/D3/D4/D5: order limits, the blocklist, refused attempts and risky numbers. */
export default async function FraudPage() {
  const { fraud, features, store, t } = await adminContext('orders.manage')
  const { business, version } = await currentSettings()
  const [blocks, report, scoring] = await Promise.all([
    fraud.listBlocks(store.id),
    fraud.report(store.id),
    features.isOn(store.id, 'fraudCheck'),
  ])
  const rules = business.fraud
  return (
    <>
      <PageTitle id="fraud" />
      <Card>
        <ActionForm action={saveBusiness} className="flex flex-col gap-3" saved={t('common.saved')}>
          <h2 className="font-semibold">{t('fraud.rules')}</h2>
          <input type="hidden" name="version" value={version} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {(['perWindow', 'windowHours', 'duplicateHours'] as const).map((k) => (
              <HintedField key={k} id={`fraud.${k}`} help={`fraud.${k}`} label={t(`fraud.${k}`)}>
                <input
                  id={`fraud.${k}`}
                  name={`fraud.${k}`}
                  type="number"
                  min={k === 'perWindow' ? 0 : 1}
                  defaultValue={rules[k]}
                  className={field}
                />
              </HintedField>
            ))}
          </div>
          <div className="flex min-h-11 items-center gap-3 text-sm font-semibold">
            <input
              id="fraud.blockDuplicates"
              type="checkbox"
              name="fraud.blockDuplicates"
              defaultChecked={rules.blockDuplicates}
              className="size-5"
            />
            <label htmlFor="fraud.blockDuplicates">{t('fraud.blockDuplicates')}</label>
            <FieldHint id="fraud.blockDuplicates" />
          </div>
          {/* D2: the courier score rule — a premium module. */}
          {scoring ? (
            <fieldset className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <legend className="mb-1 text-sm font-semibold">{t('fraud.score')}</legend>
              {(['minPct', 'minOrders'] as const).map((k) => (
                <HintedField
                  key={k}
                  id={`fraud.score.${k}`}
                  help={`fraud.score.${k}`}
                  label={t(`fraud.score_${k}`)}
                >
                  <input
                    id={`fraud.score.${k}`}
                    name={`fraud.score.${k}`}
                    type="number"
                    min={k === 'minPct' ? 0 : 1}
                    max={k === 'minPct' ? 100 : 50}
                    defaultValue={rules.score[k]}
                    className={field}
                  />
                </HintedField>
              ))}
              <HintedField
                id="fraud.score.action"
                help="fraud.score.action"
                label={t('fraud.score_action')}
              >
                <select
                  id="fraud.score.action"
                  name="fraud.score.action"
                  defaultValue={rules.score.action}
                  className={field}
                >
                  {(['hold', 'otp'] as const).map((a) => (
                    <option key={a} value={a}>
                      {t(`fraud.score_${a}`)}
                    </option>
                  ))}
                </select>
              </HintedField>
            </fieldset>
          ) : (
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
              <LockBadge label={t('common.premium')} /> {t('fraud.scoreLocked')}
            </p>
          )}
          <button className="min-h-11 w-fit rounded-control bg-button px-4 font-semibold text-button-text">
            {t('common.save')}
          </button>
        </ActionForm>
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="font-semibold">{t('fraud.blocklist')}</h2>
        <ActionForm action={addBlock} className="flex flex-wrap items-end gap-2">
          <HintedField id="block-kind" help="fraud.kind" label={t('fraud.kind')}>
            <select id="block-kind" name="kind" className={field}>
              {blockKinds.map((k) => (
                <option key={k} value={k}>
                  {t(`fraud.kind_${k}`)}
                </option>
              ))}
            </select>
          </HintedField>
          <HintedField
            id="block-value"
            help="fraud.value"
            label={t('fraud.value')}
            className="flex flex-1 flex-col gap-1.5 text-sm font-semibold"
          >
            <input id="block-value" name="value" required className={field} />
          </HintedField>
          <HintedField
            id="block-note"
            help="fraud.note"
            label={t('fraud.note')}
            className="flex flex-1 flex-col gap-1.5 text-sm font-semibold"
          >
            <input id="block-note" name="note" className={field} />
          </HintedField>
          <button className="min-h-11 rounded-control border border-line px-4 text-sm font-semibold">
            {t('fraud.block')}
          </button>
        </ActionForm>
        <ul className="peer flex flex-col divide-y divide-line text-sm" data-testid="blocklist">
          {blocks.map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-3 py-2">
              <span>
                <span className="font-semibold">{t(`fraud.kind_${b.kind}`)}</span> {b.value}{' '}
                <span className="text-muted">{b.note}</span>
              </span>
              <ActionForm action={removeBlock}>
                <input type="hidden" name="id" value={b.id} />
                <button className="min-h-11 px-2 text-sm underline">
                  {t('fraud.unblock')} {b.value}
                </button>
              </ActionForm>
            </li>
          ))}
        </ul>
        <p className="hidden text-sm text-muted peer-empty:block">{t('fraud.noBlocks')}</p>
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="font-semibold">{t('fraud.attempts')}</h2>
        <ul className="peer flex flex-col gap-1 text-sm" data-testid="attempts">
          {report.attempts.map((a) => (
            <li key={`${a.createdAt.toISOString()}${a.phone}${a.reason}`}>
              {when(a.createdAt)} · {t(`fraud.reason_${a.reason}`)} · {a.phone} · {a.ip}
            </li>
          ))}
        </ul>
        <p className="hidden text-sm text-muted peer-empty:block">{t('fraud.noAttempts')}</p>
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="font-semibold">{t('fraud.risky')}</h2>
        <ul className="peer flex flex-col gap-1 text-sm" data-testid="risky">
          {report.risky.map((r) => (
            <li key={r.phone}>
              {t('fraud.riskyRow', { phone: r.phone, lost: r.lost, total: r.total })}
            </li>
          ))}
        </ul>
        <p className="hidden text-sm text-muted peer-empty:block">{t('fraud.noRisky')}</p>
      </Card>
    </>
  )
}
