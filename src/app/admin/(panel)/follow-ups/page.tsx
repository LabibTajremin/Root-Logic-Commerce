import type { Metadata } from 'next'
import Link from 'next/link'
import { adminContext } from '../context'
import { FollowUps } from './follow-ups'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Follow-ups' }

/** F5: every open reminder, oldest due first; done ones a tap away. */
export default async function FollowUpsPage({
  searchParams,
}: {
  searchParams: Promise<{ done?: string }>
}) {
  const done = (await searchParams).done === '1'
  const { t, crm, store } = await adminContext('orders.manage')
  const [items, due] = await Promise.all([
    crm.followUps(store.id, { open: !done }),
    crm.due(store.id),
  ])
  return (
    <>
      <PageTitle id="followUps" />
      <p className="flex flex-wrap gap-4 text-sm">
        <span data-testid="due-count">{t('followUps.dueCount').replace('{{n}}', String(due))}</span>
        <Link href={done ? '/admin/follow-ups' : '/admin/follow-ups?done=1'} className="underline">
          {t(done ? 'followUps.showOpen' : 'followUps.showDone')}
        </Link>
      </p>
      <FollowUps items={items} today={crm.today()} t={t} />
    </>
  )
}
