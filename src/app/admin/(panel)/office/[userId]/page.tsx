import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Card } from '@/ui/primitives'
import { adminContext } from '../../context'
import { MonthView } from '../month-view'

export const metadata: Metadata = { title: 'Worker month' }

/** F9: one worker's month — each day's hours and lost time, and the payslip. */
export default async function WorkerMonthPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>
  searchParams: Promise<{ month?: string }>
}) {
  const [{ t, office, access, store, money }, { userId }, q] = await Promise.all([
    adminContext('settings.manage'),
    params,
    searchParams,
  ])
  const who = (await access.names(store.id)).find((p) => p.id === decodeURIComponent(userId))
  if (!who) notFound()
  const month = /^\d{4}-\d{2}$/.test(q.month ?? '') ? q.month! : office.thisMonth()
  const m = await office.month(store.id, who.id, month)
  return (
    <>
      <h1 className="font-heading text-3xl">
        {who.name} · {month}
      </h1>
      <Card className="overflow-x-auto">
        <MonthView m={m} t={t} money={money} />
      </Card>
    </>
  )
}
