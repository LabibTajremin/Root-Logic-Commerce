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

// Figma page 07 · Hearth: linen and walnut, a room photo across the page, round category tiles.

export const Header: Slots['Header'] = (p) => (
  <ThemeHeader
    {...p}
    look={{
      bar: 'border-b border-line',
      brand: 'font-heading text-[26px] font-semibold',
      mark: 'rounded-control bg-button text-button-text',
      nav: '',
    }}
  />
)

// The room photo spans the page; a linen card on it holds the headline.
export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="relative w-full">
    <HeroPhoto src={hero} className="absolute inset-0" sizes="100vw" />
    <div className="relative mx-auto flex min-h-[420px] max-w-6xl items-center px-4 py-8 md:min-h-[480px]">
      <div className="flex max-w-md flex-col gap-4 rounded-card bg-surface/95 p-6 shadow-lg md:gap-5 md:p-10">
        <h1 className="font-heading text-[34px] leading-[1.1] break-words text-accent-ink md:text-[52px]">
          {title}
        </h1>
        <p className="text-muted md:text-lg">{sub}</p>
        <div>{cta}</div>
      </div>
    </div>
  </section>
)

export const ProductCard: Slots['ProductCard'] = ({ product, action, labels }) => (
  <article className="rlc-card relative flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface">
    <CardMedia product={product} frame="" box="aspect-[4/3]" badges="left-3 top-3" />
    <div className="flex flex-1 flex-col gap-1.5 p-3">
      <CardTitle product={product} className="leading-snug font-semibold" />
      <CardRating rating={product.rating} />
      <CardPrice product={product} className="font-semibold" />
      <CardBuy product={product} action={action} labels={labels} />
    </div>
  </article>
)

export const CategoryNav: Slots['CategoryNav'] = (p) => (
  <ThemeChips
    {...p}
    chip="w-24 flex-col justify-start gap-2 py-1 text-center text-xs font-medium aria-[current=page]:text-accent-ink"
    bubble="size-16 rounded-full bg-soft text-2xl text-accent-ink"
  />
)

export const Footer: Slots['Footer'] = (p) => (
  <ThemeFooter
    {...p}
    skin={{
      root: 'border-t border-line bg-soft',
      dim: 'text-muted',
      line: 'border-line',
      pill: 'border border-line bg-surface',
    }}
  />
)
