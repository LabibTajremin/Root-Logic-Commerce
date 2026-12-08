import type { Metadata } from 'next'
import Link from 'next/link'
import { Badge, Card } from '@/ui/primitives'
import { SearchInput } from '@/ui/search-input'
import { dayOrDash, percentOrDash } from '@/modules/customers'
import { adminContext } from '../context'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Customers' }

type Search = Promise<{ q?: string; tag?: string }>

/** F7: who buys — orders, lifetime value, last order, return rate and courier record. */
export default async function CustomersPage({ searchParams }: { searchParams: Search }) {
  const { q = '', tag = '' } = await searchParams
  const { t, crm, fraud, store, money } = await adminContext('orders.manage')
  const [list, all] = await Promise.all([crm.list(store.id, { q, tag }), crm.list(store.id)])
  const scores = await fraud.scores(
    store.id,
    list.map((c) => c.phone),
  )
  const tags = [...new Set(all.flatMap((c) => c.tags))].sort()
  const field = 'min-h-11 rounded-control border border-line bg-surface px-3'
  return (
    <>
      <PageTitle id="crm" />
      <form className="flex flex-wrap items-end gap-2" role="search">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {t('crm.search')}
          <SearchInput
            name="q"
            defaultValue={q}
            clearLabel={t('common.clearSearch')}
            className={`${field} font-normal`}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-semibold">
          {t('crm.tag')}
          <select name="tag" defaultValue={tag} className={`${field} font-normal`}>
            <option value="">{t('crm.allTags')}</option>
            {tags.map((x) => (
              <option key={x} value={x}>
                {x}
              </option>
            ))}
          </select>
        </label>
        <button className="min-h-11 rounded-control bg-button px-4 font-semibold text-button-text">
          {t('crm.find')}
        </button>
      </form>
      {list.length === 0 ? (
        <Card>
          <p className="text-muted">{t('crm.empty')}</p>
        </Card>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="customers">
            <thead>
              <tr className="border-b border-line text-left">
                <th className="py-2 pr-3">{t('crm.customer')}</th>
                <th className="py-2 pr-3">{t('crm.orders')}</th>
                <th className="py-2 pr-3">{t('crm.ltv')}</th>
                <th className="py-2 pr-3">{t('crm.last')}</th>
                <th className="py-2 pr-3">{t('crm.returns')}</th>
                <th className="py-2 pr-3">{t('crm.courier')}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className="border-b border-line">
                  <td className="py-2 pr-3">
                    <Link href={`/admin/customers/${c.id}`} className="font-semibold underline">
                      {c.name}
                    </Link>
                    <span className="block text-muted">{c.phone}</span>
                    <span className="flex flex-wrap gap-1">
                      {c.tags.map((x) => (
                        <Badge key={x} tone="neutral">
                          {x}
                        </Badge>
                      ))}
                    </span>
                  </td>
                  <td className="py-2 pr-3">{c.orders}</td>
                  <td className="py-2 pr-3">{money(c.ltv)}</td>
                  <td className="py-2 pr-3">{dayOrDash(c.lastOrderAt)}</td>
                  <td className="py-2 pr-3">{percentOrDash(c.returnRate)}</td>
                  <td className="py-2 pr-3">{percentOrDash(scores[c.phone]!.pct)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
