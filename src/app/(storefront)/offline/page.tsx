import Link from 'next/link'
import type { Metadata } from 'next'
import { storefront } from '../storefront'

export const metadata: Metadata = { title: 'Offline', robots: { index: false } }

/** J6: what the installed app shows when there is no network. */
export default async function OfflinePage() {
  const { t } = await storefront()
  return (
    <section className="mx-auto flex max-w-xl flex-col items-center gap-4 px-4 py-16 text-center">
      <h1 className="font-heading text-3xl">{t('offline.title')}</h1>
      <p className="text-muted">{t('offline.body')}</p>
      <Link
        href="/"
        className="min-h-11 content-center rounded-control bg-button px-6 font-semibold text-button-text"
      >
        {t('offline.retry')}
      </Link>
    </section>
  )
}
