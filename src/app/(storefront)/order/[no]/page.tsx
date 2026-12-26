import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies, headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { orderIdOf } from '@/modules/orders'
import { textOr } from '@/modules/site-settings'
import { PLACED_COOKIE, readPreview } from '@/server/preview'
import { runtime } from '@/server/runtime'
import { normalizeHost } from '@/server/tenant'
import { DownloadPdf } from '@/ui/download-pdf'
import { PrintButton } from '@/ui/print-button'
import { purchaseEventId, trackingPlan } from '@/modules/tracking'
import { TrackOnView } from '../../ga'
import { storefront } from '../../storefront'
import { TrustStrip } from '../../trust-strip'
import { payDue } from './actions'
import { Receipt } from './receipt'

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ no: string }>
}): Promise<Metadata> => {
  const [{ no }, { t, store }] = await Promise.all([params, storefront()])
  // Also the file name a browser suggests for "Save as PDF".
  return {
    title: { absolute: t('receipt.docTitle', { no, shop: store.name }) },
    robots: { index: false },
  }
}

const button =
  'inline-flex min-h-11 items-center rounded-control border border-line px-6 font-semibold'

/**
 * C10 thank-you page. Anyone sees the number; the order itself only shows in the browser
 * that placed it (signed cookie with number + phone), otherwise the Track page needs the phone.
 */
export default async function OrderPlaced({
  params,
  searchParams,
}: {
  params: Promise<{ no: string }>
  searchParams: Promise<{ paid?: string }>
}) {
  const [{ no }, { paid }] = await Promise.all([params, searchParams])
  if (!/^\d{1,9}$/.test(no)) notFound()
  const [{ t, business, orders, store, money }, { config, container }, jar, head] =
    await Promise.all([storefront(), runtime(), cookies(), headers()])
  const host = normalizeHost(head.get('host'))
  const ty = business.thankYou
  const [placedNo, phone] = (
    readPreview(config.authSecret, store.id, jar.get(PLACED_COOKIE)?.value) ?? ''
  ).split(':')
  // BUG-21: only numbers that were really placed get a thank-you page.
  if (!(await orders.placed(store.id, Number(no)))) notFound()
  const order = placedNo === no ? await orders.trackOrder(store.id, Number(no), phone!) : null
  // C11: what is still to pay online, shown only to the browser that placed the order.
  const payable = order && (await container.payments.payable(store.id, Number(no)))
  const due = payable ? payable.payOnline - payable.paidAmount : 0
  const wa = business.contact.whatsapp.replace(/\D/g, '')
  const plan = trackingPlan(business.tracking)
  return (
    <section
      className="mx-auto flex max-w-xl flex-col items-center gap-4 border-t-4 px-4 py-16 text-center"
      style={{ borderColor: textOr(ty.accent, 'var(--color-accent)') }}
    >
      {/* H1/H2: the pixels send Purchase here only when their server doesn't (same event id). */}
      {/* BUG-21: only the placing browser reports it; the shared event id dedupes reloads. */}
      {order && (
        <TrackOnView
          name="purchase"
          params={{ transaction_id: no, currency: business.currency, value: order.total / 100 }}
          options={{
            eventId: purchaseEventId(Number(no)),
            meta: plan.metaBrowserPurchase,
            tiktok: plan.tiktokBrowserPurchase,
          }}
        />
      )}
      <h1 className="font-heading text-3xl">{textOr(ty.heading, t('success.title'))}</h1>
      <p className="text-muted">{textOr(ty.sub, t('success.body'))}</p>
      <p className="whitespace-pre-line empty:hidden" data-testid="thanks-message">
        {ty.message}
      </p>
      <p className="flex flex-col gap-1 rounded-card border border-line bg-surface px-8 py-4">
        <span className="text-sm text-muted">{t('success.orderNo')}</span>
        <span data-testid="order-no" className="font-heading text-3xl">
          #{no}
        </span>
        {order && (
          <>
            <span data-testid="order-id" className="font-semibold tabular-nums">
              {t('order.id')}: {orderIdOf(order)}
            </span>
            <span className="text-xs text-muted">{t('order.idHint')}</span>
          </>
        )}
      </p>
      {paid === '1' && (
        <p role="status" className="rlc-note" data-tone="success">
          {t('success.paid')}
        </p>
      )}
      {paid === '0' && (
        <p role="alert" className="rlc-note" data-tone="danger">
          {t('success.payFailed')}
        </p>
      )}
      {due > 0 && (
        <form action={payDue}>
          <input type="hidden" name="no" value={no} />
          <button className="inline-flex min-h-11 items-center rounded-control bg-button px-6 font-semibold text-button-text">
            {t('success.payDue', { amount: money(due) })}
          </button>
        </form>
      )}
      {order && (
        <>
          <Receipt
            o={order}
            t={t}
            money={money}
            shop={{
              name: store.name,
              logo: store.logo,
              phone: business.contact.phone,
              address: business.contact.address,
              site: host,
            }}
          />
          <div hidden={!ty.invoice} className="flex flex-wrap justify-center gap-2 print:hidden">
            <PrintButton label={t('success.print')} />
            <DownloadPdf
              target="receipt"
              file={`invoice-${no}.pdf`}
              labels={{ download: t('success.download'), busy: t('success.downloading') }}
            />
          </div>
        </>
      )}
      <div className="flex flex-wrap justify-center gap-2 print:hidden">
        <Link
          href={`/track?no=${order ? orderIdOf(order) : no}`}
          className="inline-flex min-h-11 items-center rounded-control bg-button px-6 font-semibold text-button-text"
        >
          {t('success.track')}
        </Link>
        <Link href="/" hidden={!ty.home} className={button}>
          {t('success.home')}
        </Link>
        <a
          href={`https://wa.me/${wa}?text=${encodeURIComponent(t('success.waText', { no }))}`}
          hidden={!(ty.whatsapp && wa)}
          className={button}
        >
          {t('success.whatsapp')}
        </a>
      </div>
      <TrustStrip trust={business.trust} t={t} place="thanks" />
    </section>
  )
}
