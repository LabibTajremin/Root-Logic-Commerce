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

// Figma page 12 · Care: clinical white and teal, mint panels, side-by-side product cards.

export const Header: Slots['Header'] = (p) => (
  <ThemeHeader
    {...p}
    look={{
      bar: 'border-b border-line',
      brand: 'font-heading text-[32px] font-extrabold text-accent-ink',
      mark: 'rounded-control bg-button text-button-text',
      nav: '',
    }}
  />
)

// Mint panel: a confident headline left, the pharmacy shelf photo on the right.
export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="mx-auto w-full max-w-6xl px-4 pt-4">
    <div className="grid grid-cols-[1.1fr_0.9fr] overflow-hidden rounded-card bg-accent-tint">
      <div className="flex flex-col justify-center gap-4 p-5 md:gap-5 md:p-12">
        <h1 className="font-heading text-[32px] leading-[1.1] font-extrabold break-words text-accent-ink md:text-[54px]">
          {title}
        </h1>
        <p className="max-w-md md:text-lg">{sub}</p>
        <div>{cta}</div>
      </div>
      <HeroPhoto
        src={hero}
        className="relative min-h-60 md:min-h-[360px]"
        sizes="(min-width: 768px) 40vw, 45vw"
      />
    </div>
  </section>
)

// Image left, details right on wide screens as in the Figma page; the buy row spans the card.
export const ProductCard: Slots['ProductCard'] = ({ product, action, labels }) => (
  <article className="rlc-card relative flex h-full flex-col gap-3 rounded-card border border-line bg-surface p-3 lg:grid lg:grid-cols-[2fr_3fr] lg:content-start">
    <CardMedia
      product={product}
      frame="rounded-control"
      box="aspect-square"
      badges="left-2 top-2"
    />
    <div className="flex flex-col gap-1.5 px-1">
      <CardTitle product={product} className="leading-snug font-bold" />
      <CardRating rating={product.rating} />
      <CardPrice product={product} className="text-lg font-bold" />
    </div>
    <div className="flex flex-1 flex-col lg:col-span-2">
      <CardBuy product={product} action={action} labels={labels} />
    </div>
  </article>
)

export const CategoryNav: Slots['CategoryNav'] = (p) => (
  <ThemeChips
    {...p}
    chip="rounded-full border border-line bg-surface ps-2 pe-5 font-medium aria-[current=page]:border-accent aria-[current=page]:bg-accent-tint"
    bubble="size-8 rounded-full bg-accent-tint text-accent-ink"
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
