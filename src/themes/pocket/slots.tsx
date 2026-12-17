import type { Slots } from '../_contract'
import { CardBuy, CardMedia, CardPrice, CardRating, CardTitle } from '../_parts'

// Centred headline on a dark card with a soft accent glow behind it.
export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="mx-auto max-w-6xl px-4 py-8">
    <div className="relative flex flex-col items-center gap-5 overflow-hidden rounded-card border border-line bg-surface px-6 py-14 text-center md:py-24">
      <span
        aria-hidden
        className="pointer-events-none absolute -top-32 left-1/2 size-80 -translate-x-1/2 rounded-full bg-accent opacity-25 blur-3xl"
      />
      <h1 className="relative max-w-3xl font-heading text-[36px] leading-[1.1] font-semibold md:text-[64px]">
        {title}
      </h1>
      <p className="relative max-w-xl text-lg text-muted">{sub}</p>
      <div className="relative">{cta}</div>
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
    <div className="flex flex-1 flex-col gap-1.5 px-1">
      <CardTitle product={product} className="font-heading leading-snug font-semibold" />
      <CardRating rating={product.rating} />
      <CardPrice product={product} className="text-lg font-bold" />
      <CardBuy product={product} action={action} labels={labels} />
    </div>
  </article>
)
