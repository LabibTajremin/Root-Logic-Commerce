import type { Slots } from '../_contract'
import { CardBuy, CardMedia, CardPrice, CardRating, CardTitle } from '../_parts'

// Cream panel edged with a woven band.
const Band = () => (
  <span
    aria-hidden
    className="block h-3 w-full bg-[repeating-linear-gradient(45deg,var(--color-button)_0,var(--color-button)_6px,var(--color-accent-tint)_6px,var(--color-accent-tint)_12px)]"
  />
)

export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="mx-auto max-w-6xl px-4 py-8">
    <div className="overflow-hidden rounded-card border border-line bg-soft">
      <Band />
      <div className="flex flex-col items-center gap-5 px-6 py-12 text-center md:py-20">
        <h1 className="max-w-3xl font-heading text-[40px] leading-[1.15] md:text-[64px]">
          {title}
        </h1>
        <p className="max-w-xl text-lg text-muted">{sub}</p>
        {cta}
      </div>
      <Band />
    </div>
  </section>
)

export const ProductCard: Slots['ProductCard'] = ({ product, action, labels }) => (
  <article className="rlc-card relative flex h-full flex-col gap-3 rounded-card border border-line border-t-4 border-t-button bg-surface p-3">
    <CardMedia product={product} frame="rounded-control" box="aspect-[3/4]" badges="left-2 top-2" />
    <CardTitle product={product} className="font-heading text-lg leading-snug" />
    <CardRating rating={product.rating} />
    <CardPrice product={product} className="font-bold" />
    <CardBuy product={product} action={action} labels={labels} />
  </article>
)
