import type { Slots } from '../_contract'
import {
  CardBuy,
  CardMedia,
  CardPrice,
  CardRating,
  CardTitle,
  HeroPhoto,
  ThemeChips,
  ThemeFooter,
  ThemeHeader,
} from '../_parts'
import hero from './hero.webp'

// Figma page 02 · Volt: navy bar and banner, yellow buttons, square icon tiles for categories.

export const Header: Slots['Header'] = (p) => (
  <ThemeHeader
    {...p}
    look={{
      bar: '',
      brand: 'font-heading text-[28px] font-extrabold tracking-tight',
      mark: 'rounded-control bg-button text-button-text',
      nav: 'font-medium',
    }}
  />
)

// Navy banner like a trade counter: bolt tag, bold headline, the product photo on the right.
export const Hero: Slots['Hero'] = ({ store, title, sub, cta }) => (
  <section className="mx-auto w-full max-w-6xl px-4 pt-4">
    <div className="grid grid-cols-[1.1fr_0.9fr] overflow-hidden rounded-card bg-header text-header-text">
      <div className="flex flex-col justify-center gap-3 p-5 md:gap-5 md:p-12">
        <p className="inline-flex w-fit items-center gap-2 rounded-control bg-button px-3 py-1 text-xs font-bold tracking-wider text-button-text uppercase">
          <svg aria-hidden viewBox="0 0 24 24" className="size-4 fill-current">
            <path d="M13 2 4 14h7l-1 8 9-12h-7z" />
          </svg>
          {store.name}
        </p>
        <h1 className="font-heading text-[30px] leading-[1.1] font-extrabold break-words md:text-[52px]">
          {title}
        </h1>
        <p className="max-w-md md:text-lg">{sub}</p>
        <div>{cta}</div>
      </div>
      <HeroPhoto
        src={hero}
        className="relative min-h-60 md:min-h-[400px]"
        sizes="(min-width: 768px) 40vw, 45vw"
      />
    </div>
  </section>
)

export const ProductCard: Slots['ProductCard'] = ({ product, action, labels }) => (
  <article className="rlc-card relative flex h-full flex-col gap-3 rounded-card border border-line bg-surface p-3">
    <CardMedia product={product} frame="rounded-control" box="aspect-[4/3]" badges="left-2 top-2" />
    <div className="flex flex-1 flex-col gap-1.5 px-1">
      <CardTitle product={product} className="font-heading leading-snug font-bold" />
      <CardRating rating={product.rating} />
      <CardPrice product={product} className="font-heading text-xl font-extrabold" />
      <CardBuy product={product} action={action} labels={labels} />
    </div>
  </article>
)

export const CategoryNav: Slots['CategoryNav'] = (p) => (
  <ThemeChips
    {...p}
    chip="min-w-28 flex-col justify-center gap-1.5 rounded-control bg-soft px-4 py-3 text-xs font-medium aria-[current=page]:bg-button aria-[current=page]:text-button-text"
    bubble="size-9 text-xl font-extrabold"
  />
)

export const Footer: Slots['Footer'] = (p) => (
  <ThemeFooter
    {...p}
    skin={{
      root: 'border-t border-line bg-surface',
      dim: 'text-muted',
      line: 'border-line',
      pill: 'border border-line bg-surface',
    }}
  />
)
