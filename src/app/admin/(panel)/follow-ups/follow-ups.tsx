import Link from 'next/link'
import type { FollowUp } from '@/modules/customers'
import { ActionForm } from '@/ui/action-form'
import { Badge } from '@/ui/primitives'
import { toggleFollowUp } from '../customers/actions'

/** F5: follow-ups with who/what they are about, overdue ones marked, and a Done toggle. */
export const FollowUps = ({
  items,
  today,
  t,
}: {
  items: FollowUp[]
  today: string
  t: (k: string) => string
}) =>
  items.length === 0 ? (
    <p className="text-sm text-muted">{t('followUps.empty')}</p>
  ) : (
    <ul className="flex flex-col gap-2 text-sm" data-testid="follow-ups">
      {items.map((f) => (
        <li key={f.id} className="flex flex-wrap items-center gap-2 border-b border-line pb-2">
          <span className="flex-1">
            <span className="block font-semibold">
              {f.dueOn}{' '}
              {!f.done && f.dueOn <= today && <Badge tone="warning">{t('followUps.dueNow')}</Badge>}
            </span>
            {f.note}
            {f.customer && (
              <Link href={`/admin/customers/${f.customer.id}`} className="block underline">
                {f.customer.name} · {f.customer.phone}
              </Link>
            )}
            {f.order && (
              <Link href={`/admin/orders/${f.order.id}`} className="block underline">
                #{f.order.no}
              </Link>
            )}
          </span>
          <ActionForm action={toggleFollowUp} saved={t('common.saved')}>
            <input type="hidden" name="id" value={f.id} />
            <button
              name="done"
              value={f.done ? '0' : '1'}
              className="min-h-11 rounded-control border border-line px-3 font-semibold"
            >
              {t(f.done ? 'followUps.reopen' : 'followUps.done')}
            </button>
          </ActionForm>
        </li>
      ))}
    </ul>
  )
