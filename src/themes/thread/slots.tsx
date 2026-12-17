import type { Slots } from '../_contract'
import { CardBuy, CardMedia, CardPrice, CardRating, CardTitle, initial } from '../_parts'

// Editorial split: serif headline left, a tall framed panel right.
export const Hero: Slots['Hero'] = ({ store, title, sub, cta }) => (
  <section className="mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-[1.2fr_1fr] md:items-center md:py-16">
    <div className="flex flex-col gap-5">
      <p className="text-xs font-semibold tracking-[0.3em] text-muted uppercase">{store.name}</p>
      <h1 className="font-heading text-[40px] leading-[1.1] md:text-[72px] md:leading-[1.05]">
        {title}
      </h1>
      <p className="max-w-md text-lg text-muted">{sub}</p>
      <div>{cta}</div>
    </div>
    <div aria-hidden className="relative hidden aspect-[4/5] overflow-hidden bg-soft md:block">
      <span className="absolute inset-y-0 right-0 w-1/3 bg-accent-tint" />
      <span className="absolute bottom-6 left-6 font-heading text-9xl text-muted">
        {initial(store.name)}
      </span>
    </div>
  </section>
)

export const ProductCard: Slots['ProductCard'] = ({ product, action, labels }) => (
  <article className="rlc-card relative flex h-full flex-col gap-3 bg-surface">
    <CardMedia product={product} frame="" box="aspect-[3/4]" badges="left-3 top-3" />
    <div className="flex flex-1 flex-col gap-1.5 px-1 pb-2">
      <CardTitle product={product} className="text-sm tracking-wide uppercase" />
      <CardRating rating={product.rating} />
      <CardPrice product={product} className="font-semibold" />
      <CardBuy product={product} action={action} labels={labels} />
    </div>
  </article>
)
