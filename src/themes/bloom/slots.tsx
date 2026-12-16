import type { Slots } from '../_contract'
import { CardBuy, CardMedia, CardPrice, CardRating, CardTitle } from '../_parts'

// Rounded blush panel, centred serif headline.
export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="mx-auto max-w-6xl px-4 py-8">
    <div className="flex flex-col items-center gap-5 rounded-card bg-accent-tint px-6 py-14 text-center md:py-24">
      <svg
        aria-hidden
        viewBox="0 0 24 24"
        className="size-7 fill-none stroke-current"
        strokeWidth={1.4}
      >
        <path d="M12 21c-4-3-7-6-7-10a7 7 0 0 1 14 0c0 4-3 7-7 10zM12 7v8M8 11h8" />
      </svg>
      <h1 className="max-w-3xl font-heading text-[40px] leading-[1.1] md:text-[64px]">{title}</h1>
      <p className="max-w-xl text-lg">{sub}</p>
      {cta}
    </div>
  </section>
)

export const ProductCard: Slots['ProductCard'] = ({ product, action, labels }) => (
  <article className="rlc-card relative flex h-full flex-col gap-3 text-center">
    <CardMedia product={product} frame="rounded-card" box="aspect-[4/5]" badges="left-3 top-3" />
    <div className="flex flex-1 flex-col items-center gap-1.5 px-1">
      <CardTitle product={product} className="font-heading text-lg leading-snug" />
      <CardRating rating={product.rating} />
      <CardPrice product={product} className="font-semibold" />
      <div className="flex w-full flex-1 flex-col">
        <CardBuy product={product} action={action} labels={labels} />
      </div>
    </div>
  </article>
)
