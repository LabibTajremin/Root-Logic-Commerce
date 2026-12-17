import type { Metadata } from 'next'
import { ActionForm } from '@/ui/action-form'
import { Badge, Card } from '@/ui/primitives'
import { adminContext } from '../context'
import { Locked } from '../locked'
import { addSupplier, cancelPurchase, orderPurchase, paySupplier, receivePurchase } from './actions'
import { LINES } from './lines'
import { HintedField } from '../field-hint'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Purchases' }

const field = 'min-h-11 rounded-control border border-line bg-surface px-3 font-normal'
const label = 'flex flex-col gap-1 text-sm font-semibold'
const button = 'min-h-11 w-fit rounded-control bg-button px-4 font-semibold text-button-text'
const small = 'min-h-11 rounded-control border border-line px-3 text-sm font-semibold'

/** G4: suppliers and what is owed, purchase orders, receiving stock in. */
export default async function PurchasesPage() {
  const { t, purchases, catalog, features, store, money } = await adminContext('stock.manage')
  if (!(await features.isOn(store.id, 'purchases')))
    return <Locked title={t('purchases.title')} text={t('purchases.locked')} t={t} />
  const [suppliers, orders, all] = await Promise.all([
    purchases.suppliers(store.id),
    purchases.list(store.id),
    catalog.listProducts(store.id),
  ])
  // Variant stock is set per variant, so purchases stock plain products.
  const products = all.filter((p) => p.options.length === 0)
  const today = purchases.today()
  return (
    <>
      <PageTitle id="purchases" />
      <p className="text-sm text-muted">{t('purchases.help')}</p>
      <Card className="flex flex-col gap-3">
        <h2 className="font-heading text-xl">{t('purchases.suppliers')}</h2>
        <ActionForm
          action={addSupplier}
          saved={t('common.saved')}
          className="flex flex-wrap items-end gap-3"
        >
          <HintedField
            id="purchases-name"
            help="purchases.name"
            label={t('purchases.supplierName')}
            className={label}
          >
            <input id="purchases-name" name="name" required maxLength={120} className={field} />
          </HintedField>
          <HintedField
            id="purchases-phone"
            help="purchases.phone"
            label={t('purchases.phone')}
            className={label}
          >
            <input id="purchases-phone" name="phone" maxLength={20} className={field} />
          </HintedField>
          <HintedField
            id="purchases-note"
            help="purchases.note"
            label={t('purchases.note')}
            className={label}
          >
            <input id="purchases-note" name="note" maxLength={200} className={field} />
          </HintedField>
          <button className={button}>{t('purchases.addSupplier')}</button>
        </ActionForm>
        <ul className="peer flex flex-col gap-3" data-testid="suppliers">
          {suppliers.map((s) => (
            <li key={s.id} className="flex flex-col gap-2 border-b border-line pb-3">
              <p className="flex flex-wrap justify-between gap-2">
                <span className="font-semibold">
                  {s.name} <span className="font-normal text-muted">{s.phone}</span>
                </span>
                <span>{t('purchases.due', { amount: money(s.due) })}</span>
              </p>
              <ActionForm
                action={paySupplier}
                saved={t('common.saved')}
                className="flex flex-wrap items-end gap-2"
              >
                <input type="hidden" name="supplierId" value={s.id} />
                <HintedField
                  id={`pay-amount-${s.id}`}
                  help="purchases.amount"
                  label={t('purchases.amount')}
                  className={label}
                >
                  <input
                    id={`pay-amount-${s.id}`}
                    type="number"
                    name="amount"
                    min={1}
                    step="any"
                    required
                    aria-label={`${t('purchases.amount')}: ${s.name}`}
                    className={field}
                  />
                </HintedField>
                <HintedField
                  id={`pay-paidOn-${s.id}`}
                  help="purchases.paidOn"
                  label={t('purchases.paidOn')}
                  className={label}
                >
                  <input
                    id={`pay-paidOn-${s.id}`}
                    type="date"
                    name="paidOn"
                    required
                    defaultValue={today}
                    aria-label={`${t('purchases.paidOn')}: ${s.name}`}
                    className={field}
                  />
                </HintedField>
                <input type="hidden" name="note" value="" />
                <button className={small}>{t('purchases.pay')}</button>
              </ActionForm>
            </li>
          ))}
        </ul>
        <p className="hidden text-sm text-muted peer-empty:block">{t('purchases.noSuppliers')}</p>
      </Card>
      {suppliers.length > 0 && (
        <Card>
          <ActionForm
            action={orderPurchase}
            saved={t('common.saved')}
            className="flex flex-col gap-3"
          >
            <h2 className="font-heading text-xl">{t('purchases.new')}</h2>
            <HintedField
              id="purchases-supplierId"
              help="purchases.supplierId"
              label={t('purchases.supplier')}
              className={label}
            >
              <select id="purchases-supplierId" name="supplierId" className={field}>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </HintedField>
            {Array.from({ length: LINES }, (_, i) => (
              <div key={i} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_120px_140px]">
                <select
                  name={`product.${i}`}
                  aria-label={`${t('purchases.product')} ${i + 1}`}
                  className={field}
                >
                  <option value="">{t('purchases.pick')}</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  name={`qty.${i}`}
                  min={1}
                  aria-label={`${t('purchases.qty')} ${i + 1}`}
                  className={field}
                />
                <input
                  type="number"
                  name={`cost.${i}`}
                  min={0}
                  step="any"
                  aria-label={`${t('purchases.unitCost')} ${i + 1}`}
                  className={field}
                />
              </div>
            ))}
            <HintedField
              id="purchase-note"
              help="purchases.orderNote"
              label={t('purchases.note')}
              className={label}
            >
              <input id="purchase-note" name="note" maxLength={200} className={field} />
            </HintedField>
            <button className={button}>{t('purchases.order')}</button>
          </ActionForm>
        </Card>
      )}
      <Card className="flex flex-col gap-3">
        <h2 className="font-heading text-xl">{t('purchases.orders')}</h2>
        <ul className="peer flex flex-col gap-3" data-testid="purchase-orders">
          {orders.map((o) => (
            <li key={o.id} className="flex flex-col gap-1 border-b border-line pb-3 text-sm">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">PO #{o.no}</span>
                <Badge tone={o.status === 'received' ? 'success' : 'neutral'}>
                  {t(`purchases.st.${o.status}`)}
                </Badge>
                <span>{o.supplier}</span>
                <span className="ml-auto font-semibold">{money(o.total)}</span>
              </p>
              <p className="text-muted">
                {o.lines
                  .map((l) => `${l.product} × ${l.quantity} @ ${money(l.unitCost)}`)
                  .join(' · ')}
              </p>
              {o.status === 'ordered' && (
                <div className="flex gap-2">
                  <ActionForm action={receivePurchase}>
                    <input type="hidden" name="id" value={o.id} />
                    <button className={small} aria-label={`${t('purchases.receive')}: PO #${o.no}`}>
                      {t('purchases.receive')}
                    </button>
                  </ActionForm>
                  <ActionForm action={cancelPurchase}>
                    <input type="hidden" name="id" value={o.id} />
                    <button
                      className={`${small} text-danger`}
                      aria-label={`${t('purchases.cancel')}: PO #${o.no}`}
                    >
                      {t('purchases.cancel')}
                    </button>
                  </ActionForm>
                </div>
              )}
            </li>
          ))}
        </ul>
        <p className="hidden text-sm text-muted peer-empty:block">{t('purchases.noOrders')}</p>
      </Card>
    </>
  )
}
