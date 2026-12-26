import { lineName, orderIdOf, type OrderDetail } from '@/modules/orders'
import { BrandLogo, ShopMonogram } from '@/ui/brand-logo'

type Props = {
  o: OrderDetail
  t: (k: string, v?: Record<string, string | number>) => string
  money: (minor: number) => string
  shop: { name: string; logo: string | null; phone: string; address: string; site: string }
}

const Row = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => (
  <div className={`flex justify-between gap-4 ${strong ? 'text-base font-semibold' : ''}`}>
    <dt className={strong ? '' : 'text-muted'}>{label}</dt>
    <dd className="tabular-nums">{value}</dd>
  </div>
)

/**
 * The shopper's invoice and money receipt: on screen it is the order card, on paper (or "Save
 * as PDF") it is the only thing printed — globals.css hides everything else around it.
 */
export const Receipt = ({ o, t, money, shop }: Props) => {
  const due = Math.max(o.total - o.paidAmount, 0)
  const paid = due === 0
  const date = o.createdAt.toLocaleString(t('receipt.dateLocale'), {
    timeZone: 'Asia/Dhaka',
    dateStyle: 'medium',
    timeStyle: 'short',
  })
  return (
    <article
      id="receipt"
      data-pdf-page
      className="rlc-receipt w-full overflow-hidden rounded-card border border-line bg-surface text-start text-sm text-text print:rounded-none print:border-0"
      data-testid="placed-order"
    >
      <div className="h-1.5 bg-accent" />
      <div className="flex flex-col gap-6 p-5 sm:p-8 print:p-[14mm]">
        <header className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-start sm:justify-between print:flex-row print:items-start print:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <BrandLogo src={shop.logo} fallback={<ShopMonogram name={shop.name} />} />
            <div className="min-w-0">
              <p className="font-heading text-2xl leading-tight">{shop.name}</p>
              <p className="text-xs text-muted">
                {[shop.address, shop.phone, shop.site].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
          <div className="shrink-0 sm:text-end print:text-end">
            <p className="text-xs font-semibold tracking-[0.18em] text-text uppercase">
              {t('receipt.title')}
            </p>
            <p className="font-heading text-2xl">#{o.orderNo}</p>
            <p className="font-semibold tabular-nums">
              {t('order.id')}: {orderIdOf(o)}
            </p>
            <p className="text-xs text-muted">{date}</p>
          </div>
        </header>

        <div className="grid gap-4 sm:grid-cols-2 print:grid-cols-2">
          <section>
            <h2 className="mb-1 text-xs font-semibold tracking-wider text-muted uppercase">
              {t('invoice.billTo')}
            </h2>
            <p className="font-semibold">{o.shipName}</p>
            <p>{o.shipPhone}</p>
            <p className="text-muted">
              {o.shipAddress}, {o.shipArea}, {o.shipDistrict}
            </p>
          </section>
          <section className="sm:text-end print:text-end">
            <h2 className="mb-1 text-xs font-semibold tracking-wider text-muted uppercase">
              {t('receipt.payment')}
            </h2>
            {/* Both labels render; data-paid picks one, so paper and screen always agree. */}
            <div data-paid={paid} className="group">
              <p className="group-data-[paid=true]:hidden">{t('order.cod')}</p>
              <p className="hidden group-data-[paid=true]:block">{t('payment.paid')}</p>
              <p className="mt-1 inline-block rounded-control border-2 border-danger px-2 py-0.5 text-xs font-bold tracking-wider text-danger uppercase group-data-[paid=true]:border-success group-data-[paid=true]:text-success">
                <span className="group-data-[paid=true]:hidden">{t('receipt.stampDue')}</span>
                <span className="hidden group-data-[paid=true]:inline">
                  {t('receipt.stampPaid')}
                </span>
              </p>
            </div>
          </section>
        </div>

        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-soft text-xs tracking-wider text-muted uppercase print:bg-soft">
              <th className="px-3 py-2 text-start font-semibold">{t('receipt.item')}</th>
              <th className="px-3 py-2 text-end font-semibold whitespace-nowrap">
                {t('receipt.qty')}
              </th>
              <th className="hidden px-3 py-2 text-end font-semibold whitespace-nowrap sm:table-cell print:table-cell">
                {t('receipt.price')}
              </th>
              <th className="px-3 py-2 text-end font-semibold whitespace-nowrap">
                {t('receipt.amount')}
              </th>
            </tr>
          </thead>
          <tbody>
            {o.items.map((i) => (
              <tr key={i.id} className="border-b border-line">
                <td className="px-3 py-2.5">{lineName(i)}</td>
                <td className="px-3 py-2.5 text-end tabular-nums">{i.quantity}</td>
                <td className="hidden px-3 py-2.5 text-end tabular-nums sm:table-cell print:table-cell">
                  {money(i.unitPrice)}
                </td>
                <td className="px-3 py-2.5 text-end tabular-nums">
                  {money(i.unitPrice * i.quantity)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="ms-auto flex w-full max-w-72 flex-col gap-1.5">
          <Row label={t('order.subtotal')} value={money(o.subtotal)} />
          <Row label={t('order.delivery')} value={money(o.deliveryCharge)} />
          <div data-none={o.discount === 0} className="data-[none=true]:hidden">
            <Row
              label={[t('order.discount'), o.couponCode].filter(Boolean).join(' · ')}
              value={`−${money(o.discount)}`}
            />
          </div>
          <div className="my-1 border-t border-line" />
          <Row label={t('order.total')} value={money(o.total)} strong />
          <Row label={t('receipt.paidSoFar')} value={money(o.paidAmount)} />
          <Row label={t('receipt.due')} value={money(due)} strong />
        </dl>

        <footer className="border-t border-line pt-4 text-center text-xs text-muted">
          <p className="font-semibold text-text">{t('receipt.thanks', { shop: shop.name })}</p>
          <p>{t('receipt.computer')}</p>
        </footer>
      </div>
    </article>
  )
}
