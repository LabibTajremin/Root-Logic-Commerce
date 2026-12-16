import type { Slots } from '../_contract'
import { CardBuy, CardMedia, CardPrice, CardRating, CardTitle } from '../_parts'

// Thin serif headline framed by hairlines.
export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="mx-auto max-w-6xl px-4 py-10">
    <div className="flex flex-col items-center gap-6 border-y border-line py-14 text-center md:py-24">
      <span aria-hidden className="h-px w-16 bg-accent" />
      <h1 className="max-w-3xl font-heading text-[44px] leading-[1.05] font-light tracking-wide md:text-[76px]">
        {title}
      </h1>
      <p className="max-w-xl text-sm tracking-[0.2em] text-muted uppercase">{sub}</p>
      {cta}
    </div>
  </section>
)

export const ProductCard: Slots['ProductCard'] = ({ product, action, labels }) => (
  <article className="rlc-card relative flex h-full flex-col gap-3 border border-line bg-surface p-3 text-center">
    <CardMedia product={product} frame="" box="aspect-square" badges="left-2 top-2" />
    <div className="flex flex-1 flex-col items-center gap-1.5">
      <CardTitle product={product} className="font-heading text-xl leading-snug" />
      <CardRating rating={product.rating} />
      <CardPrice product={product} className="text-sm tracking-widest" />
      <div className="flex w-full flex-1 flex-col">
        <CardBuy product={product} action={action} labels={labels} />
      </div>
    </div>
  </article>
)
