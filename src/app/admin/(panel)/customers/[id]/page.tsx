import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { isUuid } from '@/modules/shared'
import { ActionForm } from '@/ui/action-form'
import { Badge, Card } from '@/ui/primitives'
import { dayOrDash, percentOrDash } from '@/modules/customers'
import { adminContext } from '../../context'
import { HintedField } from '../../field-hint'
import { FollowUps } from '../../follow-ups/follow-ups'
import { addFollowUp, addNote, blockCustomer, saveTags } from '../actions'

export const metadata: Metadata = { title: 'Customer' }

const field = 'min-h-11 rounded-control border border-line bg-surface px-3 font-normal'
const small = 'min-h-11 w-fit rounded-control border border-line px-3 text-sm font-semibold'

/** F7: one customer — numbers, tags, notes, follow-ups, contact and block. */
export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!isUuid(id)) notFound()
  const { t, crm, fraud, store, money } = await adminContext('orders.manage')
  const c = await crm.get(store.id, id).catch(() => notFound())
  const [notes, open, blocks, scores] = await Promise.all([
    crm.notes(store.id, id),
    crm.followUps(store.id, { open: true, customerId: id }),
    fraud.listBlocks(store.id),
    fraud.scores(store.id, [c.phone]),
  ])
  const blocked = blocks.some((b) => b.kind === 'phone' && b.value === c.phone)
  const score = scores[c.phone]!.pct
  const stats: [string, string][] = [
    [t('crm.orders'), String(c.orders)],
    [t('crm.ltv'), money(c.ltv)],
    [t('crm.last'), dayOrDash(c.lastOrderAt)],
    [t('crm.returns'), percentOrDash(c.returnRate)],
    [t('crm.courier'), percentOrDash(score)],
  ]
  return (
    <>
      <h1 className="font-heading text-3xl">{c.name}</h1>
      <p className="flex flex-wrap gap-4 text-sm">
        <Link href="/admin/customers" className="underline">
          {t('common.back')}
        </Link>
        <a href={`https://wa.me/88${c.phone}`} className="font-semibold underline">
          WhatsApp
        </a>
        <a href={`tel:${c.phone}`} className="font-semibold underline">
          {t('crm.call')} {c.phone}
        </a>
        <Link href={`/admin/orders?q=${c.phone}`} className="font-semibold underline">
          {t('crm.seeOrders')}
        </Link>
        {blocked && <Badge tone="danger">{t('crm.blocked')}</Badge>}
      </p>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5" data-testid="customer-stats">
        {stats.map(([k, v]) => (
          <div
            key={k}
            className="flex flex-col gap-1 rounded-card border border-line bg-surface p-4"
          >
            <dt className="text-xs text-muted">{k}</dt>
            <dd className="text-lg font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <h2 className="font-heading text-xl">{t('crm.tags')}</h2>
          <ActionForm
            action={saveTags}
            saved={t('common.saved')}
            className="flex flex-wrap items-end gap-2"
          >
            <input type="hidden" name="id" value={c.id} />
            <HintedField
              id="crm-tags"
              help="crm.tags"
              label={t('crm.tagsHelp')}
              className="flex flex-1 flex-col gap-1 text-sm font-semibold"
            >
              <input id="crm-tags" name="tags" defaultValue={c.tags.join(', ')} className={field} />
            </HintedField>
            <button className={small}>{t('common.save')}</button>
          </ActionForm>
          <h2 className="font-heading text-xl">{t('crm.notes')}</h2>
          <ActionForm action={addNote} saved={t('common.saved')} className="flex flex-col gap-2">
            <input type="hidden" name="id" value={c.id} />
            <HintedField
              id="crm-text"
              help="crm.text"
              label={t('crm.note')}
              className="flex flex-col gap-1 text-sm font-semibold"
            >
              <textarea id="crm-text" name="text" rows={2} required className={`${field} py-2`} />
            </HintedField>
            <button className={small}>{t('crm.addNote')}</button>
          </ActionForm>
          <ul className="flex flex-col gap-2 text-sm" data-testid="notes">
            {notes.map((n) => (
              <li key={n.id} className="border-b border-line pb-2">
                <span className="block text-xs text-muted">
                  {n.createdAt.toISOString().slice(0, 10)}
                </span>
                {n.text}
              </li>
            ))}
          </ul>
        </Card>
        <Card className="flex flex-col gap-3">
          <h2 className="font-heading text-xl">{t('followUps.title')}</h2>
          <ActionForm
            action={addFollowUp}
            saved={t('common.saved')}
            className="flex flex-wrap items-end gap-2"
          >
            <input type="hidden" name="customerId" value={c.id} />
            <HintedField
              id="crm-dueOn"
              help="crm.dueOn"
              label={t('followUps.due')}
              className="flex flex-col gap-1 text-sm font-semibold"
            >
              <input
                id="crm-dueOn"
                name="dueOn"
                type="date"
                required
                defaultValue={crm.today()}
                className={field}
              />
            </HintedField>
            <HintedField
              id="followup-note"
              help="crm.followUpNote"
              label={t('followUps.note')}
              className="flex flex-1 flex-col gap-1 text-sm font-semibold"
            >
              <input id="followup-note" name="note" required className={field} />
            </HintedField>
            <button className={small}>{t('followUps.add')}</button>
          </ActionForm>
          <FollowUps items={open} today={crm.today()} t={t} />
          {!blocked && (
            <ActionForm
              action={blockCustomer}
              saved={t('common.saved')}
              className="flex flex-wrap items-end gap-2"
            >
              <input type="hidden" name="id" value={c.id} />
              <HintedField
                id="block-note"
                help="crm.blockNote"
                label={t('crm.blockWhy')}
                className="flex flex-1 flex-col gap-1 text-sm font-semibold"
              >
                <input id="block-note" name="note" className={field} />
              </HintedField>
              <button className={`${small} text-danger`}>{t('crm.block')}</button>
            </ActionForm>
          )}
        </Card>
      </div>
    </>
  )
}
