import type { Metadata } from 'next'
import Link from 'next/link'
import { reportKinds } from '@/modules/reports'
import { currentSettings } from '@/server/request'
import { ActionForm } from '@/ui/action-form'
import { Card } from '@/ui/primitives'
import { adminContext } from '../context'
import { Locked } from '../locked'
import { saveDailySummary } from './actions'
import { reportQuery } from './range'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Reports' }

type Search = Promise<{ type?: string; from?: string; to?: string; days?: string }>
const field = 'min-h-11 rounded-control border border-line bg-surface px-3 font-normal'

/** G3: sales, products, categories, customers, slow-moving stock and stock value, with CSV. */
export default async function ReportsPage({ searchParams }: { searchParams: Search }) {
  const [{ t, reports, features, store, money }, { business }, params] = await Promise.all([
    adminContext('settings.manage'),
    currentSettings(),
    searchParams,
  ])
  if (!(await features.isOn(store.id, 'reports')))
    return <Locked title={t('reports.title')} text={t('reports.locked')} t={t} />
  const q = reportQuery(params, reports.clock())
  const table = await reports.table(store.id, q.kind, q.from, q.to, q.days)
  const query = (kind: string) => `?type=${kind}&from=${q.from}&to=${q.to}&days=${q.days}`
  const s = business.dailySummary
  return (
    <>
      <PageTitle id="reports" />
      <nav aria-label={t('reports.title')} className="flex flex-wrap gap-2">
        {reportKinds.map((k) => (
          <Link
            key={k}
            href={`/admin/reports${query(k)}`}
            aria-current={k === q.kind ? 'page' : undefined}
            className="min-h-11 content-center rounded-full border border-line px-4 text-sm font-semibold aria-[current]:bg-button aria-[current]:text-button-text"
          >
            {t(`reports.kind.${k}`)}
          </Link>
        ))}
        <Link
          href="/admin/couriers/report"
          className="min-h-11 content-center px-2 text-sm underline"
        >
          {t('reports.courier')}
        </Link>
      </nav>
      <form className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="type" value={q.kind} />
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {t('reports.from')}
          <input type="date" name="from" defaultValue={q.from} className={field} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {t('reports.to')}
          <input type="date" name="to" defaultValue={q.to} className={field} />
        </label>
        {q.kind === 'slow' && (
          <label className="flex flex-col gap-1 text-sm font-semibold">
            {t('reports.days')}
            <input
              type="number"
              name="days"
              min={1}
              max={365}
              defaultValue={q.days}
              className={field}
            />
          </label>
        )}
        <button className="min-h-11 rounded-control bg-button px-4 font-semibold text-button-text">
          {t('reports.show')}
        </button>
        <a
          href={`/admin/reports/export${query(q.kind)}`}
          download
          className="min-h-11 content-center font-semibold underline"
        >
          {t('reports.csv')}
        </a>
      </form>
      {table.rows.length === 0 ? (
        <Card>
          <p className="text-muted">{t('reports.empty')}</p>
        </Card>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="report">
            <thead>
              <tr className="border-b border-line text-left">
                {table.head.map((h) => (
                  <th key={h} className="py-2 pr-3">
                    {t(`reports.col.${h}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => (
                <tr key={i} className="border-b border-line">
                  {r.map((c, j) => (
                    <td key={j} className="py-1.5 pr-3">
                      {table.money.includes(j) ? money(Number(c)) : c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Card>
        <ActionForm
          action={saveDailySummary}
          saved={t('common.saved')}
          className="flex flex-wrap items-end gap-3"
        >
          <h2 className="w-full font-heading text-xl">{t('reports.daily')}</h2>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="on" defaultChecked={s.on} className="size-5" />
            {t('reports.dailyOn')}
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            {t('reports.time')}
            <input type="time" name="time" defaultValue={s.time} className={field} />
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            {t('reports.channel')}
            <select name="channel" defaultValue={s.channel} className={field}>
              <option value="email">{t('reports.email')}</option>
              <option value="whatsapp">WhatsApp</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-sm font-semibold">
            {t('reports.to.address')}
            <input name="to" defaultValue={s.to} className={field} />
          </label>
          <button className="min-h-11 rounded-control border border-line px-4 font-semibold">
            {t('common.save')}
          </button>
        </ActionForm>
      </Card>
    </>
  )
}
