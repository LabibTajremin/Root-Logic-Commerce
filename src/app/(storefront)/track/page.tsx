import type { Metadata } from 'next'
import { parseOrderId } from '@/modules/orders'
import { storefront } from '../storefront'
import { trackOrder } from './actions'
import { TrackForm } from './track-form'

export const metadata: Metadata = { robots: { index: false } }

export default async function TrackPage({
  searchParams,
}: {
  searchParams: Promise<{ no?: string }>
}) {
  const { t } = await storefront()
  const no = String((await searchParams).no ?? '')
  // A full order ID in the link (thank-you page, site search) shows the order at once.
  const form = new FormData()
  form.set('no', no)
  const initial = parseOrderId(no)?.code ? await trackOrder({}, form) : {}
  return (
    <section className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-8">
      <h1 className="font-heading text-3xl">{t('track.title')}</h1>
      <p className="text-muted">{t('track.intro')}</p>
      <TrackForm
        // Another ID searched from here starts over.
        key={no}
        initialNo={no}
        initial={initial}
        labels={{
          orderNo: t('track.orderNo'),
          phone: t('checkout.phone'),
          phoneHint: t('track.phoneHint'),
          id: t('order.id'),
          submit: t('track.submit'),
          notFound: t('track.notFound'),
          limited: t('error.rate.limited'),
          total: t('checkout.total'),
        }}
      />
    </section>
  )
}
