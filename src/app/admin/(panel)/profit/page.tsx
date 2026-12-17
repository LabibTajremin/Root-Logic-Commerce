import type { Metadata } from 'next'
import type { ProfitResult } from '@/modules/profit'
import { ActionForm } from '@/ui/action-form'
import { Badge, Card } from '@/ui/primitives'
import { adminContext } from '../context'
import { removeCalc, saveCalc } from './actions'
import { HintedField } from '../field-hint'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Profit calculator' }

const field = 'min-h-11 rounded-control border border-line bg-surface px-3 font-normal'
const TONE = {
  loss: 'danger',
  thin: 'warning',
  ok: 'neutral',
  good: 'success',
  excellent: 'success',
} as const

type Search = Promise<{ id?: string; compare?: string | string[] }>

/** G2: will this product make money? Inputs in taka and %, the verdict in plain words. */
export default async function ProfitPage({ searchParams }: { searchParams: Search }) {
  const params = await searchParams
  const { t, profit, store, money } = await adminContext('settings.manage')
  const history = await profit.history(store.id)
  const shown = params.id ? history.find((c) => c.id === params.id) : undefined
  const ids = [params.compare ?? []].flat()
  const compared = ids.length > 1 ? await profit.compare(store.id, ids) : []
  const rows = (r: ProfitResult): [string, string][] => [
    [t('profit.orders'), String(r.orders)],
    [t('profit.returned'), String(r.returned)],
    [t('profit.revenue'), money(r.revenue)],
    [t('profit.goods'), money(r.expenses.goods)],
    [t('profit.marketing'), money(r.expenses.marketing)],
    [t('profit.fixed'), money(r.expenses.fixed)],
    [t('profit.returnLosses'), money(r.expenses.returns)],
    [t('profit.net'), money(r.net)],
    [t('profit.margin'), `${r.margin}%`],
    [t('profit.roi'), `${r.roi}%`],
    [t('profit.cpa'), money(r.cpa)],
    [t('profit.perUnit'), money(r.perUnit)],
    [t('profit.performance'), `${r.performance}%`],
  ]
  const input = (name: string, label: string, props: Record<string, unknown> = {}) => (
    <HintedField id={`profit-${name}`} help={`profit.${name}`} label={label}>
      <input
        id={`profit-${name}`}
        name={name}
        type="number"
        min="0"
        step="any"
        className={field}
        {...props}
      />
    </HintedField>
  )
  return (
    <>
      <PageTitle id="profit" />
      <p className="text-sm text-muted">{t('profit.help')}</p>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <ActionForm action={saveCalc} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <HintedField id="profit-name" help="profit.name" label={t('profit.name')}>
              <input id="profit-name" name="name" required maxLength={100} className={field} />
            </HintedField>
            <HintedField id="profit-category" help="profit.category" label={t('profit.category')}>
              <input id="profit-category" name="category" maxLength={60} className={field} />
            </HintedField>
            {input('cost', t('profit.cost'), { required: true })}
            {input('price', t('profit.price'), { required: true })}
            {input('marketingPerOrder', t('profit.marketingPerOrder'))}
            {input('fixedPerUnit', t('profit.fixedPerUnit'))}
            {input('deliveryIncome', t('profit.deliveryIncome'))}
            {input('returnLoss', t('profit.returnLoss'))}
            {input('targetDelivered', t('profit.target'), { required: true, min: 1, step: 1 })}
            {input('cancelPct', t('profit.cancelPct'), { max: 95 })}
            {input('returnPct', t('profit.returnPct'), { max: 95 })}
            <HintedField
              id="profit-note"
              help="profit.note"
              label={t('profit.note')}
              className="flex flex-col gap-1.5 text-sm font-semibold sm:col-span-2"
            >
              <input id="profit-note" name="note" maxLength={300} className={field} />
            </HintedField>
            <button className="min-h-11 w-fit rounded-control bg-button px-4 font-semibold text-button-text">
              {t('profit.calculate')}
            </button>
          </ActionForm>
        </Card>
        {shown && (
          <section
            data-testid="profit-result"
            className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5"
          >
            <div className="flex items-center gap-3">
              <h2 className="flex-1 font-heading text-xl">{shown.input.name}</h2>
              <Badge tone={TONE[shown.result.verdict]}>
                {t(`profit.verdict.${shown.result.verdict}`)}
              </Badge>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
              {rows(shown.result).map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="text-muted">{k}</dt>
                  <dd className="text-right font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
      </div>
      {compared.length > 1 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="profit-compare">
            <caption className="text-left font-semibold">{t('profit.comparing')}</caption>
            <thead>
              <tr className="border-b border-line text-left">
                <td className="py-2 pr-3" />
                {compared.map((c) => (
                  <th key={c.id} className="py-2 pr-3">
                    {c.input.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows(compared[0]!.result).map(([k], i) => (
                <tr key={k} className="border-b border-line">
                  <th className="py-1.5 pr-3 text-left font-normal text-muted">{k}</th>
                  {compared.map((c) => (
                    <td key={c.id} className="py-1.5 pr-3 font-semibold">
                      {rows(c.result)[i]![1]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Card className="flex flex-col gap-3">
        <h2 className="font-heading text-xl">{t('profit.history')}</h2>
        {history.length === 0 ? (
          <p className="text-muted">{t('profit.empty')}</p>
        ) : (
          <>
            <form id="compare" className="contents" />
            <ul className="flex flex-col gap-2 text-sm" data-testid="profit-history">
              {history.map((c) => (
                <li
                  key={c.id}
                  className="flex flex-wrap items-center gap-3 border-b border-line pb-2"
                >
                  <label className="flex flex-1 items-center gap-2">
                    <input
                      type="checkbox"
                      name="compare"
                      value={c.id}
                      form="compare"
                      className="size-5"
                    />
                    <span>
                      <strong>{c.input.name}</strong> · {money(c.result.net)} ·{' '}
                      {t(`profit.verdict.${c.result.verdict}`)}
                    </span>
                  </label>
                  <a href={`/admin/profit?id=${c.id}`} className="underline">
                    {t('profit.open')}
                  </a>
                  <ActionForm action={removeCalc} saved={t('common.saved')}>
                    <input type="hidden" name="id" value={c.id} />
                    <button className="min-h-11 rounded-control border border-line px-3 font-semibold">
                      {t('common.remove')}
                    </button>
                  </ActionForm>
                </li>
              ))}
            </ul>
            <button
              form="compare"
              className="min-h-11 w-fit rounded-control border border-line px-4 font-semibold"
            >
              {t('profit.compare')}
            </button>
          </>
        )}
      </Card>
    </>
  )
}
