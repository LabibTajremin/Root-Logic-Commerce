import type { Metadata } from 'next'
import { requestKinds } from '@/modules/office'
import { ActionForm } from '@/ui/action-form'
import { Badge, Card } from '@/ui/primitives'
import { adminContext } from '../context'
import { HintedField } from '../field-hint'
import { Locked } from '../locked'
import { MonthView } from '../office/month-view'
import { attend, sendReport, sendRequest } from './actions'

export const metadata: Metadata = { title: 'My day' }

const field = 'min-h-11 rounded-control border border-line bg-surface px-3 font-normal'
const label = 'flex flex-col gap-1 text-sm font-semibold'
const button = 'min-h-11 rounded-control bg-button px-4 font-semibold text-button-text'
const time = (d: Date) => new Date(d.getTime() + 6 * 3_600_000).toISOString().slice(11, 16)

/** F9: clock in and out, breaks, the daily report and requests — for every worker. */
export default async function MyDayPage() {
  const { t, office, features, store, actor, money } = await adminContext('orders.manage')
  if (!(await features.isOn(store.id, 'office')))
    return <Locked title={t('office.me')} text={t('office.locked')} t={t} />
  const [d, requests, month] = await Promise.all([
    office.myDay(store.id, actor!.id),
    office.myRequests(store.id, actor!.id),
    office.month(store.id, actor!.id, office.thisMonth()),
  ])
  const today = office.today()
  const steps = !d
    ? (['clockIn'] as const)
    : d.outAt
      ? ([] as const)
      : d.breakFrom
        ? (['breakEnd', 'clockOut'] as const)
        : (['breakStart', 'clockOut'] as const)
  return (
    <>
      <h1 className="font-heading text-3xl">{t('office.me')}</h1>
      <Card className="flex flex-col gap-3">
        <p data-testid="my-day">
          {d
            ? t('office.dayLine', {
                in: time(d.inAt),
                out: d.outAt ? time(d.outAt) : '—',
                breaks: d.breakMinutes,
              })
            : t('office.notIn')}
        </p>
        <ActionForm action={attend} className="flex flex-wrap gap-2">
          {steps.map((s) => (
            <button key={s} name="step" value={s} className={button}>
              {t(`office.step.${s}`)}
            </button>
          ))}
        </ActionForm>
      </Card>
      <Card className="overflow-x-auto">
        <h2 className="mb-2 font-heading text-xl">{t('office.myMonth')}</h2>
        <MonthView m={month} t={t} money={money} />
      </Card>
      <Card>
        <ActionForm action={sendReport} saved={t('common.saved')} className="flex flex-col gap-2">
          <HintedField id="me-text" help="me.text" label={t('office.report')} className={label}>
            <textarea
              id="me-text"
              name="text"
              rows={3}
              maxLength={2000}
              required
              className={`${field} py-2`}
            />
          </HintedField>
          <button className={`${button} w-fit`}>{t('office.sendReport')}</button>
        </ActionForm>
      </Card>
      <Card className="flex flex-col gap-3">
        <ActionForm
          action={sendRequest}
          saved={t('common.saved')}
          className="flex flex-wrap items-end gap-3"
        >
          <h2 className="w-full font-heading text-xl">{t('office.ask')}</h2>
          <HintedField id="me-kind" help="me.kind" label={t('office.kind')} className={label}>
            <select id="me-kind" name="kind" className={field}>
              {requestKinds.map((k) => (
                <option key={k} value={k}>
                  {t(`office.k.${k}`)}
                </option>
              ))}
            </select>
          </HintedField>
          <HintedField id="me-fromDay" help="me.fromDay" label={t('office.from')} className={label}>
            <input
              id="me-fromDay"
              type="date"
              name="fromDay"
              required
              defaultValue={today}
              className={field}
            />
          </HintedField>
          <HintedField id="me-toDay" help="me.toDay" label={t('office.to')} className={label}>
            <input
              id="me-toDay"
              type="date"
              name="toDay"
              required
              defaultValue={today}
              className={field}
            />
          </HintedField>
          <HintedField id="me-amount" help="me.amount" label={t('office.amount')} className={label}>
            <input
              id="me-amount"
              type="number"
              name="amount"
              min={0}
              step="any"
              className={field}
            />
          </HintedField>
          <HintedField id="me-note" help="me.note" label={t('office.note')} className={label}>
            <input id="me-note" name="note" maxLength={300} className={field} />
          </HintedField>
          <button className={button}>{t('office.send')}</button>
        </ActionForm>
        <ul className="flex flex-col gap-2 text-sm" data-testid="my-requests">
          {requests.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-2 border-b border-line pb-2">
              <span className="font-semibold">{t(`office.k.${r.kind}`)}</span>
              <span>
                {r.fromDay}
                {r.toDay !== r.fromDay && ` → ${r.toDay}`}
              </span>
              {r.amount > 0 && <span>{money(r.amount)}</span>}
              <Badge
                tone={
                  r.status === 'approved'
                    ? 'success'
                    : r.status === 'rejected'
                      ? 'danger'
                      : 'neutral'
                }
              >
                {t(`office.st.${r.status}`)}
              </Badge>
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}
