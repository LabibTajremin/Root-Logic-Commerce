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

// Figma page 09 · Pulse: jet black with acid-lime, wide grotesk caps, outlined pill chips.

export const Header: Slots['Header'] = (p) => (
  <ThemeHeader
    {...p}
    look={{
      bar: 'border-b border-line',
      brand: 'font-heading text-[28px] font-bold text-accent-ink',
      mark: 'rounded-control bg-button text-button-text',
      nav: '',
    }}
  />
)

// Full-width black band: caps headline left, the gear photo fading in from the right.
export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="relative w-full overflow-hidden border-b border-line">
    <HeroPhoto
      src={hero}
      className="absolute inset-y-0 right-0 w-3/5 md:w-1/2"
      sizes="(min-width: 768px) 50vw, 60vw"
    />
    <span
      aria-hidden
      className="absolute inset-y-0 right-0 w-3/5 bg-gradient-to-r from-bg to-transparent md:w-1/2"
    />
    <div className="relative mx-auto flex min-h-[340px] max-w-6xl flex-col justify-center gap-4 px-4 py-10 md:min-h-[440px] md:gap-5">
      <h1 className="max-w-[60%] font-heading text-[34px] leading-[1] font-bold break-words uppercase md:max-w-2xl md:text-[76px]">
        {title}
      </h1>
      <p className="max-w-[55%] text-muted md:max-w-md md:text-lg">{sub}</p>
      <div>{cta}</div>
    </div>
  </section>
)

export const ProductCard: Slots['ProductCard'] = ({ product, action, labels }) => (
  <article className="rlc-card relative flex h-full flex-col gap-3 rounded-card border border-line bg-surface p-3">
    <CardMedia product={product} frame="rounded-control" box="aspect-[4/3]" badges="left-2 top-2" />
    <div className="flex flex-1 flex-col gap-1.5 px-1">
      <CardTitle product={product} className="font-heading leading-snug font-bold" />
      <CardRating rating={product.rating} />
      <CardPrice product={product} className="font-heading text-xl font-bold" />
      <CardBuy product={product} action={action} labels={labels} />
    </div>
  </article>
)

export const CategoryNav: Slots['CategoryNav'] = (p) => (
  <ThemeChips
    {...p}
    chip="rounded-full border border-line px-5 font-medium aria-[current=page]:border-button aria-[current=page]:bg-button aria-[current=page]:text-button-text"
  />
)

export const Footer: Slots['Footer'] = (p) => (
  <ThemeFooter
    {...p}
    skin={{
      root: 'border-t border-line',
      dim: 'text-muted',
      line: 'border-line',
      pill: 'border border-line bg-surface',
    }}
  />
)
