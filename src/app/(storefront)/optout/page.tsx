import type { Metadata } from 'next'
import { storefront } from '../storefront'
import { OptOutForm } from './opt-out-form'

export const metadata: Metadata = { title: 'Stop messages', robots: { index: false } }

/** H6: the link at the end of every marketing message. */
export default async function OptOutPage({
  searchParams,
}: {
  searchParams: Promise<{ t?: string }>
}) {
  const [{ t }, { t: token = '' }] = await Promise.all([storefront(), searchParams])
  return (
    <section className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-8">
      <h1 className="font-heading text-3xl">{t('optout.title')}</h1>
      <p className="text-muted">{t('optout.intro')}</p>
      <OptOutForm
        token={token}
        labels={{ confirm: t('optout.confirm'), done: t('optout.done'), bad: t('optout.bad') }}
      />
    </section>
  )
}
