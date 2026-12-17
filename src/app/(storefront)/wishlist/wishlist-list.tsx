'use client'

import Link from 'next/link'
import { formatMoney, type MoneyFormat } from '@/modules/shared'
import { Icon } from '@/ui/icon'
import { added } from '../cart-buttons'
import { openCart } from '../cart-store'
import { useWishlist, wishlist } from '../wishlist-store'

type Labels = Record<'empty' | 'toCart' | 'remove' | 'browse', string>

export const WishlistList = ({
  labels,
  moneyFormat,
}: {
  labels: Labels
  moneyFormat: MoneyFormat
}) => {
  const items = useWishlist()
  return (
    <>
      <ul className="peer flex flex-col divide-y divide-line">
        {items.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center gap-3 py-3">
            <Link href={`/p/${i.slug}`} className="flex-1 font-semibold underline">
              {i.name}
            </Link>
            <span>{formatMoney(i.price, moneyFormat)}</span>
            <button
              type="button"
              onClick={() => (added(i, 1), wishlist.remove(i.id), openCart())}
              className="min-h-11 rounded-control bg-button px-4 text-sm font-semibold text-button-text"
            >
              {labels.toCart}
            </button>
            <button
              type="button"
              onClick={() => wishlist.remove(i.id)}
              className="min-h-11 px-2 text-sm text-danger underline"
            >
              {labels.remove}
            </button>
          </li>
        ))}
      </ul>
      <div className="hidden flex-col items-center gap-4 rounded-card border border-dashed border-line bg-surface px-6 py-14 text-center peer-empty:flex">
        <span className="flex size-16 items-center justify-center rounded-full bg-soft text-accent">
          <Icon name="heart" size={28} />
        </span>
        <p className="max-w-sm text-base text-muted">{labels.empty}</p>
        <Link
          href="/search"
          className="inline-flex min-h-11 items-center rounded-control bg-button px-6 font-semibold text-button-text"
        >
          {labels.browse}
        </Link>
      </div>
    </>
  )
}
