import type { Metadata } from 'next'
import { variantLabel } from '@/modules/catalog'
import { lineName, posMethods } from '@/modules/orders'
import { drawerDiff } from '@/modules/pos'
import { isUuid } from '@/modules/shared'
import { currentSettings } from '@/server/request'
import { ActionForm } from '@/ui/action-form'
import { Card } from '@/ui/primitives'
import { PrintButton } from '@/ui/print-button'
import { adminContext } from '../context'
import { Locked } from '../locked'
import { closeShift, openShift } from './actions'
import { Terminal, type PosItem } from './terminal'
import { FieldHint, HintedField } from '../field-hint'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'POS' }

const field = 'min-h-11 rounded-control border border-line bg-surface px-3 font-normal'
const button = 'min-h-11 w-fit rounded-control bg-button px-4 font-semibold text-button-text'

type Search = Promise<{ sold?: string; closed?: string }>

/** G5: the shop counter — open a shift, sell, print the receipt, count and close. */
export default async function PosPage({ searchParams }: { searchParams: Search }) {
  const [{ t, pos, catalog, orders, features, store, actor, money }, { business }, q] =
    await Promise.all([adminContext('orders.manage'), currentSettings(), searchParams])
  if (!(await features.isOn(store.id, 'pos')))
    return <Locked title={t('pos.title')} text={t('pos.locked')} t={t} />
  const shift = await pos.current(store.id, actor!.id)
  const closed = q.closed === undefined ? null : Number(q.closed)
  if (!shift)
    return (
      <>
        <PageTitle id="pos" />
        {closed !== null && (
          <p role="status" data-testid="shift-closed">
            {t('pos.closedMsg', {
              diff: `${drawerDiff(closed).sign}${money(drawerDiff(closed).amount)}`,
            })}
          </p>
        )}
        <Card>
          <ActionForm action={openShift} className="flex flex-wrap items-end gap-3">
            <HintedField
              id="pos-openingCash"
              help="pos.openingCash"
              label={t('pos.openingCash')}
              className="flex flex-col gap-1 text-sm font-semibold"
            >
              <input
                id="pos-openingCash"
                type="number"
                name="openingCash"
                min={0}
                step="any"
                required
                className={field}
              />
            </HintedField>
            <button className={button}>{t('pos.open')}</button>
          </ActionForm>
        </Card>
      </>
    )
  const [products, sum] = await Promise.all([
    catalog.listProducts(store.id, { status: 'active' }),
    pos.summary(store.id, actor!.id),
  ])
  const withOptions = products.filter((p) => p.options.length > 0)
  const variants = await catalog.listVariants(
    store.id,
    withOptions.map((p) => p.id),
  )
  const items = products.flatMap((p): PosItem[] =>
    p.options.length === 0
      ? [{ productId: p.id, variantId: null, name: p.name, price: p.price, sku: p.sku }]
      : variants
          .filter((v) => v.productId === p.id)
          .map((v) => ({
            productId: p.id,
            variantId: v.id,
            name: lineName({ name: p.name, variantLabel: variantLabel(p.options, v.options) }),
            price: v.price,
            sku: v.sku,
          })),
  )
  const sold = q.sold && isUuid(q.sold) ? await orders.getOrder(store.id, q.sold) : null
  return (
    <>
      <PageTitle id="pos" />
      {sold && (
        <Card className="flex flex-col gap-2 text-sm">
          <section className="flex flex-col gap-1" data-testid="receipt">
            <h2 className="font-heading text-xl">
              {t('pos.receipt')} #{sold.orderNo}
            </h2>
            {sold.items.map((i) => (
              <p key={i.id} className="flex justify-between">
                <span>
                  {lineName(i)} × {i.quantity}
                </span>
                <span>{money(i.unitPrice * i.quantity)}</span>
              </p>
            ))}
            <p className="flex justify-between font-semibold">
              <span>{t('pos.total')}</span>
              <span>{money(sold.total)}</span>
            </p>
            <p>{t(`pos.m.${sold.paymentMethod}`)}</p>
          </section>
          <PrintButton label={t('pos.print')} />
        </Card>
      )}
      <Terminal
        items={items}
        methods={posMethods.map((m) => ({ value: m, label: t(`pos.m.${m}`) }))}
        moneyFormat={{ banglaDigits: business.banglaDigits, currency: business.currency }}
        labels={Object.fromEntries(
          [
            'find',
            'notFound',
            'sale',
            'less',
            'more',
            'discount',
            'total',
            'method',
            'received',
            'change',
            'short',
            'phone',
            'name',
            'complete',
          ].map((k) => [k, t(`pos.${k}`)]),
        )}
        hints={Object.fromEntries(
          (['find', 'discount', 'method', 'received', 'phone', 'name'] as const).map((k) => [
            k,
            <FieldHint key={k} id={`pos.${k}`} anchor={`pos-${k}`} />,
          ]),
        )}
      />
      <Card>
        <ActionForm action={closeShift} className="flex flex-wrap items-end gap-3">
          <p className="w-full text-sm" data-testid="shift-summary">
            {t('pos.summary', {
              sales: sum.sales,
              total: money(sum.total),
              expected: money(sum.expectedCash),
            })}
          </p>
          <HintedField
            id="pos-countedCash"
            help="pos.countedCash"
            label={t('pos.counted')}
            className="flex flex-col gap-1 text-sm font-semibold"
          >
            <input
              id="pos-countedCash"
              type="number"
              name="countedCash"
              min={0}
              step="any"
              required
              className={field}
            />
          </HintedField>
          <button className={button}>{t('pos.close')}</button>
        </ActionForm>
      </Card>
    </>
  )
}
