import type { Slots } from '../_contract'
import { CardBuy, CardMedia, CardPrice, CardRating, CardTitle } from '../_parts'

// Sunny rounded panel with soft bubbles.
export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="mx-auto max-w-6xl px-4 py-8">
    <div className="relative flex flex-col items-start gap-5 overflow-hidden rounded-card bg-soft px-6 py-12 md:px-12 md:py-20">
      <span aria-hidden className="absolute -top-10 right-10 size-40 rounded-full bg-accent-tint" />
      <span
        aria-hidden
        className="absolute right-40 bottom-6 hidden size-16 rounded-full bg-accent-tint md:block"
      />
      <h1 className="relative max-w-2xl font-heading text-[40px] leading-[1.1] font-black md:text-[60px]">
        {title}
      </h1>
      <p className="relative max-w-xl text-lg text-muted">{sub}</p>
      <div className="relative">{cta}</div>
    </div>
  </section>
)

export const ProductCard: Slots['ProductCard'] = ({ product, action, labels }) => (
  <article className="rlc-card relative flex h-full flex-col gap-3 rounded-card bg-surface p-3 shadow-md">
    <CardMedia product={product} frame="rounded-card" box="aspect-square" badges="left-3 top-3" />
    <div className="flex flex-1 flex-col gap-1.5 px-1">
      <CardTitle product={product} className="font-heading text-lg leading-snug font-extrabold" />
      <CardRating rating={product.rating} />
      <CardPrice product={product} className="text-lg font-black" />
      <CardBuy product={product} action={action} labels={labels} />
    </div>
  </article>
)
