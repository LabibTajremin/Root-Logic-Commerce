import type { Slots } from '../_contract'
import { CardBuy, CardMedia, CardPrice, CardRating, CardTitle } from '../_parts'

// A wide calm strip with a serif caption card laid over it.
export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="mx-auto max-w-6xl px-4 py-8">
    <div className="relative flex min-h-80 items-end rounded-card bg-soft p-4 md:min-h-[28rem] md:p-10">
      <div className="flex max-w-lg flex-col gap-4 rounded-card bg-surface p-6 md:p-8">
        <h1 className="font-heading text-[40px] leading-[1.1] md:text-[64px]">{title}</h1>
        <p className="text-muted">{sub}</p>
        <div>{cta}</div>
      </div>
    </div>
  </section>
)

export const ProductCard: Slots['ProductCard'] = ({ product, action, labels }) => (
  <article className="rlc-card relative flex h-full flex-col gap-3">
    <CardMedia product={product} frame="rounded-card" box="aspect-[4/5]" badges="left-3 top-3" />
    <div className="flex flex-1 flex-col gap-1">
      <CardTitle product={product} className="font-heading text-lg leading-snug" />
      <CardRating rating={product.rating} />
      <CardPrice product={product} className="text-muted" />
      <CardBuy product={product} action={action} labels={labels} />
    </div>
  </article>
)
