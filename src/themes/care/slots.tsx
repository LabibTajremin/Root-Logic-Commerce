import type { Slots } from '../_contract'
import { CardBuy, CardMedia, CardPrice, CardRating, CardTitle } from '../_parts'

// Trust-first banner: a shield mark and the shop's promise.
export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="mx-auto max-w-6xl px-4 py-8">
    <div className="flex flex-col gap-5 rounded-card border border-line bg-accent-tint px-6 py-12 md:flex-row md:items-center md:justify-between md:px-12">
      <div className="flex flex-col gap-4">
        <h1 className="max-w-2xl font-heading text-[36px] leading-[1.15] font-extrabold md:text-[52px]">
          {title}
        </h1>
        <p className="max-w-xl text-lg">{sub}</p>
        <div>{cta}</div>
      </div>
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="hidden size-40 shrink-0 fill-none stroke-current md:block"
        strokeWidth={1}
      >
        <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6zM12 8v8M8 12h8" />
      </svg>
    </div>
  </section>
)

export const ProductCard: Slots['ProductCard'] = ({ product, action, labels }) => (
  <article className="rlc-card relative flex h-full flex-col gap-3 rounded-card border border-line bg-surface p-3">
    <CardMedia
      product={product}
      frame="rounded-control"
      box="aspect-square"
      badges="left-2 top-2"
    />
    <CardTitle product={product} className="leading-snug font-semibold" />
    <CardRating rating={product.rating} />
    <CardPrice product={product} className="text-lg font-bold" />
    <CardBuy product={product} action={action} labels={labels} />
  </article>
)
