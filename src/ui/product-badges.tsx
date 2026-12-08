import type { CardBadge } from '@/modules/catalog'
import type { ProductView } from '@/themes/_contract'

/** A3 badges on a product card/page: "Save N%" then the owner's badge; themes pass the position. */
export const ProductBadges = ({ badges, className }: { badges: CardBadge[]; className: string }) =>
  badges.length > 0 && (
    <span className={`flex flex-col items-start gap-1 ${className}`}>
      {badges.map((b) => (
        <span
          key={b.text}
          data-tone={b.tone}
          className="rlc-badge rounded-full px-2.5 py-0.5 text-xs font-semibold"
        >
          {b.text}
        </span>
      ))}
    </span>
  )

/** A4: "Only N left" — shown only when the storefront computed a count. */
export const StockLeft = ({ n, label }: { n: number | null; label: string }) =>
  n !== null && (
    <p className="rlc-note" data-tone="warning">
      {label.replace('{{n}}', String(n))}
    </p>
  )

/** Stars and review count on a product card — nothing until the product has approved reviews. */
export const CardRating = ({ rating }: { rating: ProductView['rating'] }) =>
  rating !== null && (
    <p className="flex items-center gap-1 text-xs" data-testid="card-rating">
      <span aria-hidden className="tracking-tight text-warning">
        {'★'.repeat(Math.round(rating.average)) + '☆'.repeat(5 - Math.round(rating.average))}
      </span>
      <span aria-hidden className="text-muted">
        {rating.average} ({rating.count})
      </span>
      <span className="sr-only">{rating.label}</span>
    </p>
  )
