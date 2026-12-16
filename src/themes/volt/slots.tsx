import type { Slots } from '../_contract'
import { CardBuy, CardMedia, CardPrice, CardRating, CardTitle } from '../_parts'

// Dark header-coloured band with a bolt tag: reads like a trade counter.
export const Hero: Slots['Hero'] = ({ store, title, sub, cta }) => (
  <section className="bg-header text-header-text">
    <div className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-12 md:py-20">
      <p className="inline-flex w-fit items-center gap-2 rounded-control bg-button px-3 py-1 text-xs font-bold tracking-wider text-button-text uppercase">
        <svg aria-hidden viewBox="0 0 24 24" className="size-4 fill-current">
          <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
        </svg>
        {store.name}
      </p>
      <h1 className="max-w-3xl font-heading text-[36px] font-extrabold leading-[1.1] md:text-[56px]">
        {title}
      </h1>
      <p className="max-w-2xl text-lg">{sub}</p>
      <div>{cta}</div>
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
    <CardTitle product={product} className="font-heading leading-snug font-semibold" />
    <CardRating rating={product.rating} />
    <CardPrice product={product} className="font-heading text-xl font-extrabold" />
    <CardBuy product={product} action={action} labels={labels} />
  </article>
)
