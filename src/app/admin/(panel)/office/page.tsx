import type { Metadata } from 'next'
import Link from 'next/link'
import { ActionForm } from '@/ui/action-form'
import { Card } from '@/ui/primitives'
import { adminContext } from '../context'
import { HintedField } from '../field-hint'
import { Locked } from '../locked'
import { decideRequest, saveProfile } from './actions'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Office' }

const field = 'min-h-11 w-28 rounded-control border border-line bg-surface px-2 font-normal'
const small = 'min-h-11 rounded-control border border-line px-3 text-sm font-semibold'
const time = (d: Date) => new Date(d.getTime() + 6 * 3_600_000).toISOString().slice(11, 16)

/** F9: the team today, requests to approve, pay and hours per worker, and this month's payroll. */
export default async function OfficePage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>
}) {
  const [{ t, office, access, features, store, money }, q] = await Promise.all([
    adminContext('settings.manage'),
    searchParams,
  ])
  if (!(await features.isOn(store.id, 'office')))
    return <Locked title={t('office.title')} text={t('office.locked')} t={t} />
  const month = /^\d{4}-\d{2}$/.test(q.month ?? '') ? q.month! : office.thisMonth()
  const [people, team, pending, payroll, profiles] = await Promise.all([
    access.names(store.id),
    office.team(store.id),
    office.pending(store.id),
    office.payroll(store.id, month),
    office.profiles(store.id),
  ])
  const profile = (id: string) => profiles.find((p) => p.userId === id)
  return (
    <>
      <PageTitle id="office" />
      <Card className="overflow-x-auto">
        <h2 className="mb-2 font-heading text-xl">{t('office.today')}</h2>
        <table className="w-full text-sm" data-testid="team-today">
          <thead>
            <tr className="border-b border-line text-left">
              <th className="py-2 pr-3">{t('office.person')}</th>
              <th className="py-2 pr-3">{t('office.in')}</th>
              <th className="py-2 pr-3">{t('office.out')}</th>
              <th className="py-2 pr-3">{t('office.late')}</th>
              <th className="py-2 pr-3">{t('office.lost')}</th>
              <th className="py-2 pr-3">{t('office.target')}</th>
              <th className="py-2 pr-3">{t('office.report')}</th>
            </tr>
          </thead>
          <tbody>
            {team.map((m) => (
              <tr key={m.profile.userId} className="border-b border-line">
                <td className="py-2 pr-3 font-semibold">
                  <Link
                    href={`/admin/office/${encodeURIComponent(m.profile.userId)}`}
                    className="underline"
                  >
                    {m.profile.name}
                  </Link>
                </td>
                <td className="py-2 pr-3">{m.day ? time(m.day.inAt) : t('office.absent')}</td>
                <td className="py-2 pr-3">{m.day?.outAt ? time(m.day.outAt) : '—'}</td>
                <td className="py-2 pr-3">{m.day?.late ?? 0}</td>
                <td className="py-2 pr-3">{m.day?.lost ?? 0}</td>
                <td className="py-2 pr-3">
                  {m.done}/{m.profile.dailyTarget}
                </td>
                <td className="py-2 pr-3">{m.report}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card className="flex flex-col gap-2">
        <h2 className="font-heading text-xl">{t('office.requests')}</h2>
        <ul className="peer flex flex-col gap-2 text-sm" data-testid="requests">
          {pending.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-2 border-b border-line pb-2">
              <span className="font-semibold">{r.name}</span>
              <span>
                {t(`office.k.${r.kind}`)} · {r.fromDay} → {r.toDay} · {money(r.amount)} · {r.note}
              </span>
              <ActionForm action={decideRequest} className="ml-auto flex gap-2">
                <input type="hidden" name="id" value={r.id} />
                <button
                  name="answer"
                  value="approve"
                  className={small}
                  aria-label={`${t('office.approve')}: ${r.name} ${r.fromDay}`}
                >
                  {t('office.approve')}
                </button>
                <button
                  name="answer"
                  value="reject"
                  className={`${small} text-danger`}
                  aria-label={`${t('office.reject')}: ${r.name} ${r.fromDay}`}
                >
                  {t('office.reject')}
                </button>
              </ActionForm>
            </li>
          ))}
        </ul>
        <p className="hidden text-sm text-muted peer-empty:block">{t('office.noRequests')}</p>
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="font-heading text-xl">{t('office.pay')}</h2>
        <p className="text-sm text-muted">{t('office.payHelp')}</p>
        {people.map((p) => (
          <ActionForm
            key={p.id}
            action={saveProfile}
            saved={t('common.saved')}
            className="flex flex-wrap items-end gap-2 border-b border-line pb-3"
          >
            <input type="hidden" name="userId" value={p.id} />
            <span className="w-full font-semibold">{p.name}</span>
            {(
              [
                ['salary', 'number', (profile(p.id)?.salary ?? 0) / 100],
                ['shiftStart', 'time', profile(p.id)?.shiftStart ?? '10:00'],
                ['shiftEnd', 'time', profile(p.id)?.shiftEnd ?? '19:00'],
                ['graceMinutes', 'number', profile(p.id)?.graceMinutes ?? 10],
                ['breakMinutes', 'number', profile(p.id)?.breakMinutes ?? 60],
                ['dailyTarget', 'number', profile(p.id)?.dailyTarget ?? 0],
              ] as const
            ).map(([k, type, v]) => (
              <HintedField
                key={k}
                id={`${k}-${p.id}`}
                help={`office.${k}`}
                label={t(`office.f.${k}`)}
                className="flex flex-col gap-1 text-xs font-semibold"
              >
                <input
                  id={`${k}-${p.id}`}
                  name={k}
                  type={type}
                  min={0}
                  step="any"
                  required
                  defaultValue={v}
                  aria-label={`${t(`office.f.${k}`)}: ${p.name}`}
                  className={field}
                />
              </HintedField>
            ))}
            <button className={small}>{t('common.save')}</button>
          </ActionForm>
        ))}
      </Card>
      <Card className="overflow-x-auto">
        <form className="mb-3 flex items-end gap-2">
          <label className="flex flex-col gap-1 text-sm font-semibold">
            {t('office.month')}
            <input type="month" name="month" defaultValue={month} className={field} />
          </label>
          <button className={small}>{t('office.show')}</button>
        </form>
        <table className="w-full text-sm" data-testid="payroll">
          <thead>
            <tr className="border-b border-line text-left">
              <th className="py-2 pr-3">{t('office.person')}</th>
              <th className="py-2 pr-3">{t('office.present')}</th>
              <th className="py-2 pr-3">{t('office.absentDays')}</th>
              <th className="py-2 pr-3">{t('office.lost')}</th>
              <th className="py-2 pr-3">{t('office.deductions')}</th>
              <th className="py-2 pr-3">{t('office.advances')}</th>
              <th className="py-2 pr-3">{t('office.net')}</th>
            </tr>
          </thead>
          <tbody>
            {payroll.map((r) => (
              <tr key={r.userId} className="border-b border-line">
                <td className="py-2 pr-3 font-semibold">{r.name}</td>
                <td className="py-2 pr-3">
                  {r.slip.present}/{r.slip.workdays}
                </td>
                <td className="py-2 pr-3">{r.slip.absent}</td>
                <td className="py-2 pr-3">{r.slip.lostMinutes}</td>
                <td className="py-2 pr-3">{money(r.slip.deductions)}</td>
                <td className="py-2 pr-3">{money(r.slip.advances)}</td>
                <td className="py-2 pr-3 font-semibold">{money(r.slip.net)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </>
  )
}
