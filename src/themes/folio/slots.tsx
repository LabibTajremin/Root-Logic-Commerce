import type { Slots } from '../_contract'
import { CardBuy, CardMedia, CardPrice, CardRating, CardTitle } from '../_parts'

// Ruled paper card with a quote-style headline.
export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="mx-auto max-w-6xl px-4 py-8">
    <div className="flex flex-col gap-5 rounded-card border border-line bg-surface bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_31px,var(--color-line)_31px,var(--color-line)_32px)] px-6 py-12 md:px-16 md:py-20">
      <span aria-hidden className="font-heading text-7xl leading-none text-muted">
        &ldquo;
      </span>
      <h1 className="max-w-3xl font-heading text-[36px] leading-[1.15] italic md:text-[56px]">
        {title}
      </h1>
      <p className="max-w-xl text-lg text-muted">{sub}</p>
      <div>{cta}</div>
    </div>
  </section>
)

export const ProductCard: Slots['ProductCard'] = ({ product, action, labels }) => (
  <article className="rlc-card relative flex h-full flex-col gap-3 rounded-card border border-line bg-surface p-3">
    <CardMedia
      product={product}
      frame="rounded-control shadow-sm"
      box="aspect-[2/3]"
      badges="left-2 top-2"
    />
    <CardTitle product={product} className="font-heading leading-snug font-semibold" />
    <CardRating rating={product.rating} />
    <CardPrice product={product} className="font-semibold" />
    <CardBuy product={product} action={action} labels={labels} />
  </article>
)
