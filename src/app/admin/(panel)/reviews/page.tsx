import type { Metadata } from 'next'
import Link from 'next/link'
import { reviewStatuses, type ReviewStatus } from '@/modules/reviews'
import { ActionForm } from '@/ui/action-form'
import { photoTypes } from '@/ui/photo-types'
import { Badge, Button, Card } from '@/ui/primitives'
import { adminContext } from '../context'
import { FieldHint, HintedField } from '../field-hint'
import Image from 'next/image'
import { addScreenshot, moderateReview, removeScreenshot, replyReview } from './actions'

export const metadata: Metadata = { title: 'Reviews' }

const tone = { pending: 'warning', approved: 'success', rejected: 'neutral' } as const

/** A7: moderation queue — approve, hide, reply. */
export default async function ReviewsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>
}) {
  const { status } = await searchParams
  const { reviews, catalog, store, t } = await adminContext('products.manage')
  const filter = reviewStatuses.find((s) => s === status)
  const [list, products, shots] = await Promise.all([
    reviews.queue(store.id, filter),
    catalog.listProducts(store.id),
    reviews.screenshots(store.id),
  ])
  const nameOf = new Map(products.map((p) => [p.id, p.name]))
  const tabs: (ReviewStatus | undefined)[] = [undefined, ...reviewStatuses]
  return (
    <>
      <h1 className="font-heading text-3xl">{t('reviews.adminTitle')}</h1>
      <p className="text-sm text-muted">{t('reviews.adminHint')}</p>
      <nav aria-label={t('reviews.adminTitle')} className="flex flex-wrap gap-2">
        {tabs.map((s) => (
          <Link
            key={s ?? 'all'}
            href={s ? `/admin/reviews?status=${s}` : '/admin/reviews'}
            aria-current={s === filter ? 'page' : undefined}
            className="min-h-11 content-center rounded-full border border-line px-4 text-sm font-semibold aria-[current=page]:bg-button aria-[current=page]:text-button-text"
          >
            {t(s ? `reviews.status_${s}` : 'reviews.all')}
          </Link>
        ))}
      </nav>
      <ul className="peer flex flex-col gap-3">
        {list.map((r) => (
          <li key={r.id}>
            <Card className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{nameOf.get(r.productId)}</span>
                <Badge tone={tone[r.status]}>{t(`reviews.status_${r.status}`)}</Badge>
              </div>
              <p>
                <span aria-label={t('reviews.stars', { n: r.rating })}>{'★'.repeat(r.rating)}</span>{' '}
                <span className="font-semibold">{r.name}</span>
              </p>
              <p className="whitespace-pre-line text-muted">{r.body}</p>
              <ActionForm action={moderateReview} className="flex gap-2">
                <input type="hidden" name="id" value={r.id} />
                <Button type="submit" name="status" value="approved" icon="check">
                  {t('reviews.approve')}
                </Button>
                <Button type="submit" name="status" value="rejected" variant="secondary">
                  {t('reviews.reject')}
                </Button>
              </ActionForm>
              <ActionForm
                action={replyReview}
                saved={t('common.saved')}
                className="flex flex-col gap-2"
              >
                <input type="hidden" name="id" value={r.id} />
                <div className="flex items-center gap-1">
                  <label htmlFor={`reply-${r.id}`} className="text-sm font-semibold">
                    {t('reviews.replyLabel')}
                  </label>
                  <FieldHint id="reviews.reply" anchor={`reply-${r.id}`} />
                </div>
                <textarea
                  id={`reply-${r.id}`}
                  name="reply"
                  rows={2}
                  defaultValue={r.reply ?? ''}
                  className="rounded-control border border-line bg-surface p-3"
                />
                <Button type="submit" variant="secondary">
                  {t('reviews.saveReply')}
                </Button>
              </ActionForm>
            </Card>
          </li>
        ))}
      </ul>
      <p className="hidden text-muted peer-empty:block">{t('reviews.empty')}</p>
      <Card className="flex flex-col gap-4">
        <h2 className="font-semibold">{t('shots.title')}</h2>
        <p className="text-sm text-muted">{t('shots.hint')}</p>
        <ActionForm action={addScreenshot} className="flex flex-wrap items-end gap-3">
          <HintedField
            id="shot-file"
            help="shots.file"
            label={t('shots.file')}
            className="flex flex-col gap-1 text-sm font-semibold"
          >
            <input
              id="shot-file"
              name="file"
              type="file"
              required
              accept={photoTypes}
              className="text-sm font-normal"
            />
          </HintedField>
          <HintedField
            id="shot-caption"
            help="shots.caption"
            label={t('shots.caption')}
            className="flex flex-1 flex-col gap-1 text-sm font-semibold"
          >
            <input
              id="shot-caption"
              name="caption"
              maxLength={120}
              className="min-h-11 rounded-control border border-line bg-surface px-3 font-normal"
            />
          </HintedField>
          <Button type="submit" icon="upload">
            {t('shots.add')}
          </Button>
        </ActionForm>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="screenshots">
          {shots.map((s) => (
            <li key={s.id} className="flex flex-col gap-2">
              <span className="relative aspect-[9/16] overflow-hidden rounded-control bg-soft">
                <Image
                  src={`/api/media/${s.mediaId}`}
                  alt={s.caption}
                  fill
                  sizes="160px"
                  className="object-cover"
                />
              </span>
              <ActionForm action={removeScreenshot}>
                <input type="hidden" name="id" value={s.id} />
                <button className="min-h-11 text-sm text-danger underline">
                  {t('media.remove')}
                </button>
              </ActionForm>
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}
