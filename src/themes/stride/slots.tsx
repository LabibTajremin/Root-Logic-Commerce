import type { Slots } from '../_contract'
import { CardBuy, CardMedia, CardPrice, CardRating, CardTitle } from '../_parts'

// Huge condensed headline over a slanted accent block.
export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="mx-auto max-w-6xl px-4 py-8">
    <div className="relative overflow-hidden rounded-card bg-soft px-6 py-12 md:px-12 md:py-16">
      <span
        aria-hidden
        className="absolute inset-y-0 -right-16 hidden w-2/5 -skew-x-12 bg-accent md:block"
      />
      <h1 className="relative max-w-3xl font-heading text-[60px] leading-[0.95] uppercase md:text-[112px]">
        {title}
      </h1>
      <p className="relative mt-4 max-w-md text-lg text-muted">{sub}</p>
      <div className="relative mt-6">{cta}</div>
    </div>
  </section>
)

export const ProductCard: Slots['ProductCard'] = ({ product, action, labels }) => (
  <article className="rlc-card relative flex h-full flex-col gap-3 rounded-card bg-surface p-3 shadow-sm">
    <CardMedia product={product} frame="rounded-card" box="aspect-square" badges="left-3 top-3" />
    <div className="flex flex-1 flex-col gap-1 px-1">
      <CardTitle product={product} className="font-heading text-2xl leading-none uppercase" />
      <CardRating rating={product.rating} />
      <CardPrice product={product} className="text-lg font-bold" />
      <CardBuy product={product} action={action} labels={labels} />
    </div>
  </article>
)
