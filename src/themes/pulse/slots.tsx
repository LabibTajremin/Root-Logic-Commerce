import type { Slots } from '../_contract'
import { CardBuy, CardMedia, CardPrice, CardRating, CardTitle } from '../_parts'

// Dark slab cut by a diagonal accent stripe.
export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="mx-auto max-w-6xl px-4 py-8">
    <div className="relative overflow-hidden rounded-card border border-line bg-surface px-6 py-12 md:px-12 md:py-20">
      <span
        aria-hidden
        className="absolute -top-10 right-10 hidden h-[150%] w-24 rotate-[20deg] bg-accent md:block"
      />
      <h1 className="relative max-w-3xl font-heading text-[44px] leading-[1] font-bold uppercase md:text-[80px]">
        {title}
      </h1>
      <p className="relative mt-4 max-w-md text-lg text-muted">{sub}</p>
      <div className="relative mt-6">{cta}</div>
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
    <CardTitle product={product} className="font-heading leading-snug font-bold uppercase" />
    <CardRating rating={product.rating} />
    <CardPrice product={product} className="text-lg font-bold" />
    <CardBuy product={product} action={action} labels={labels} />
  </article>
)
