import Link from 'next/link'
import type { ReactNode } from 'react'
import { CardRating, ProductBadges, StockLeft } from '@/ui/product-badges'
import { ProductImage } from '@/ui/product-image'
import type { ProductView } from './_contract'

// Card building blocks shared by the industry themes; each theme picks frame, ratio and type.

export const initial = (name: string) => name.trim().charAt(0).toUpperCase()

/** Duplicate of the title link: hidden from AT and tab order to avoid a nameless link. */
export const CardMedia = ({
  product,
  frame,
  box,
  badges,
}: {
  product: ProductView
  /** Classes on the link around the picture (rounding, border). */
  frame: string
  /** Classes on the fixed-ratio picture box. */
  box: string
  /** Where the badges sit. */
  badges: string
}) => (
  <Link
    href={`/p/${product.slug}`}
    aria-hidden
    tabIndex={-1}
    className={`relative z-10 block overflow-hidden ${frame}`}
  >
    <span
      className={`rlc-media relative flex items-center justify-center bg-soft font-heading text-5xl text-muted ${box}`}
    >
      {product.image ? (
        <ProductImage image={product.image} sizes="(min-width: 768px) 25vw, 50vw" />
      ) : (
        initial(product.name)
      )}
    </span>
    <ProductBadges badges={product.badges} className={`absolute ${badges}`} />
  </Link>
)

export const CardTitle = ({ product, className }: { product: ProductView; className: string }) => (
  <Link href={`/p/${product.slug}`} className={`after:absolute after:inset-0 ${className}`}>
    {product.name}
  </Link>
)

export const CardPrice = ({ product, className }: { product: ProductView; className: string }) => (
  <p className="flex flex-wrap items-baseline gap-2">
    <span className={className}>{product.price}</span>
    {product.compareAt && <s className="text-sm text-muted">{product.compareAt}</s>}
  </p>
)

export { CardRating }

/** Low-stock note, then the add button or "sold out". */
export const CardBuy = ({
  product,
  action,
  labels,
}: {
  product: ProductView
  action: ReactNode
  labels: { soldOut: string; left: string }
}) => (
  <div className="mt-auto">
    <StockLeft n={product.left} label={labels.left} />
    {product.inStock ? (
      <div className="relative z-10">{action}</div>
    ) : (
      <p className="rlc-note" data-tone="danger">
        {labels.soldOut}
      </p>
    )}
  </div>
)
