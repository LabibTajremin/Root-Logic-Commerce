import type { Metadata } from 'next'
import { bdRange } from '@/modules/reports'
import { percentOrDash } from '@/modules/customers'
import { currentSettings } from '@/server/request'
import { ActionForm } from '@/ui/action-form'
import { Card } from '@/ui/primitives'
import { adminContext } from '../context'
import { Locked } from '../locked'
import { saveAutoAssign } from './actions'
import { FieldHint } from '../field-hint'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Staff & auto-assign' }

/** F6: auto-assign rules, today so far, and the staff report for the last 30 days. */
export default async function StaffPage() {
  const [{ t, assign, access, features, store, money }, { business }] = await Promise.all([
    adminContext('settings.manage'),
    currentSettings(),
  ])
  if (!(await features.isOn(store.id, 'autoAssign')))
    return <Locked title={t('staff.title')} text={t('staff.locked')} t={t} />
  const day = assign.today()
  const from = new Date(Date.parse(day) - 29 * 86_400_000).toISOString().slice(0, 10)
  const [people, today, report] = await Promise.all([
    access.names(store.id),
    assign.todaySoFar(store.id),
    assign.report(store.id, bdRange(from, day)),
  ])
  // Assignments go with their user, so everyone in the report is in the list.
  const name = (id: string) => people.find((p) => p.id === id)!.name
  const r = business.autoAssign
  return (
    <>
      <PageTitle id="staff" />
      <p className="text-sm text-muted">{t('staff.help')}</p>
      <Card>
        <ActionForm
          action={saveAutoAssign}
          saved={t('common.saved')}
          className="flex flex-col gap-3"
        >
          <div className="flex items-center gap-2 text-sm">
            <input
              id="staff-orders"
              type="checkbox"
              name="orders"
              defaultChecked={r.orders}
              className="size-5"
            />
            <label htmlFor="staff-orders">{t('staff.orders')}</label>
            <FieldHint id="staff.orders" anchor="staff-orders" />
          </div>
          <div className="flex items-center gap-2 text-sm">
            <input
              id="staff-drafts"
              type="checkbox"
              name="drafts"
              defaultChecked={r.drafts}
              className="size-5"
            />
            <label htmlFor="staff-drafts">{t('staff.drafts')}</label>
            <FieldHint id="staff.drafts" anchor="staff-drafts" />
          </div>
          <div className="flex items-center gap-2 text-sm">
            <input
              id="staff-sticky"
              type="checkbox"
              name="sticky"
              defaultChecked={r.sticky}
              className="size-5"
            />
            <label htmlFor="staff-sticky">{t('staff.sticky')}</label>
            <FieldHint id="staff.sticky" anchor="staff-sticky" />
          </div>
          <table className="w-full max-w-lg text-sm">
            <thead>
              <tr className="border-b border-line text-left">
                <th className="py-2 pr-3">{t('staff.person')}</th>
                <th className="py-2 pr-3">{t('staff.gets')}</th>
                <th className="py-2 pr-3">{t('staff.away')}</th>
                <th className="py-2 pr-3">{t('staff.todaySoFar')}</th>
              </tr>
            </thead>
            <tbody>
              {people.map((p) => (
                <tr key={p.id} className="border-b border-line" data-testid={`staff-${p.name}`}>
                  <td className="py-2 pr-3">{p.name}</td>
                  <td className="py-2 pr-3">
                    <input
                      type="checkbox"
                      name="staff"
                      value={p.id}
                      defaultChecked={r.staff.includes(p.id)}
                      aria-label={`${t('staff.gets')}: ${p.name}`}
                      className="size-5"
                    />
                  </td>
                  <td className="py-2 pr-3">
                    <input
                      type="checkbox"
                      name="away"
                      value={p.id}
                      defaultChecked={r.away.includes(p.id)}
                      aria-label={`${t('staff.away')}: ${p.name}`}
                      className="size-5"
                    />
                  </td>
                  <td className="py-2 pr-3">{today.get(p.id) ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button className="min-h-11 w-fit rounded-control bg-button px-4 font-semibold text-button-text">
            {t('common.save')}
          </button>
        </ActionForm>
      </Card>
      {/* Focusable so keyboard users can scroll the report on a phone. */}
      <div
        tabIndex={0}
        role="region"
        aria-label={t('staff.report')}
        className="overflow-x-auto outline-offset-2"
      >
        <table className="w-full text-sm" data-testid="staff-report">
          <caption className="text-left font-semibold">{t('staff.report')}</caption>
          <thead>
            <tr className="border-b border-line text-left">
              {[
                'person',
                'orders',
                'open',
                'confirmed',
                'shipped',
                'delivered',
                'returned',
                'cancelled',
                'value',
                'confirmRate',
                'success',
              ].map((k) => (
                <th key={k} className="py-2 pr-3">
                  {t(`staff.col.${k}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {report.map((s) => (
              <tr key={s.userId} className="border-b border-line">
                <td className="py-1.5 pr-3">{name(s.userId)}</td>
                <td className="py-1.5 pr-3">{s.orders}</td>
                <td className="py-1.5 pr-3">{s.open}</td>
                <td className="py-1.5 pr-3">{s.confirmed}</td>
                <td className="py-1.5 pr-3">{s.shipped}</td>
                <td className="py-1.5 pr-3">{s.delivered}</td>
                <td className="py-1.5 pr-3">{s.returned}</td>
                <td className="py-1.5 pr-3">{s.cancelled}</td>
                <td className="py-1.5 pr-3">{money(s.deliveredValue)}</td>
                <td className="py-1.5 pr-3">{percentOrDash(s.confirmRate)}</td>
                <td className="py-1.5 pr-3">{percentOrDash(s.deliverySuccess)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
