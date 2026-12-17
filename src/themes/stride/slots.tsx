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

// Figma page 04 · Stride: condensed caps, black and blaze orange, round soft chips.

export const Header: Slots['Header'] = (p) => (
  <ThemeHeader
    {...p}
    look={{
      bar: '',
      brand: 'font-heading text-[32px] tracking-wide uppercase',
      mark: 'rounded-full bg-button text-button-text',
      nav: 'justify-center-safe font-semibold',
    }}
  />
)

// Huge condensed caps beside the shoe on its blaze-orange ground.
export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="mx-auto w-full max-w-6xl px-4 pt-4">
    <div className="grid grid-cols-[1.1fr_0.9fr] overflow-hidden rounded-card bg-soft">
      <div className="flex flex-col justify-center gap-3 p-5 md:gap-4 md:p-12">
        <h1 className="font-heading text-[48px] leading-[0.95] break-words uppercase md:text-[112px]">
          {title}
        </h1>
        <p className="max-w-md text-muted md:text-lg md:tracking-[0.2em] md:uppercase">{sub}</p>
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
  <article className="rlc-card relative flex h-full flex-col gap-3 rounded-card bg-surface p-3 shadow-sm">
    <CardMedia product={product} frame="rounded-card" box="aspect-[4/3]" badges="left-3 top-3" />
    <div className="flex flex-1 flex-col gap-1 px-1">
      <CardTitle product={product} className="font-heading text-2xl leading-none uppercase" />
      <CardRating rating={product.rating} />
      <CardPrice product={product} className="text-lg font-bold" />
      <CardBuy product={product} action={action} labels={labels} />
    </div>
  </article>
)

export const CategoryNav: Slots['CategoryNav'] = (p) => (
  <ThemeChips
    {...p}
    chip="justify-center rounded-full bg-soft px-6 font-medium aria-[current=page]:bg-accent-tint aria-[current=page]:text-accent-ink md:min-w-28"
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
