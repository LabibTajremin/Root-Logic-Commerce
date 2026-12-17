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

// Figma page 03 · Pocket: midnight glass, electric-blue accents, rounded pill chips.

export const Header: Slots['Header'] = (p) => (
  <ThemeHeader
    {...p}
    look={{
      bar: 'border-b border-line',
      brand: 'font-heading text-[26px] font-semibold',
      mark: 'rounded-full bg-button text-button-text',
      nav: 'justify-center-safe',
    }}
  />
)

// Dark glowing card: headline left, the device photo bleeding in on the right.
export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="mx-auto w-full max-w-6xl px-4 pt-4">
    <div className="relative grid grid-cols-[1.1fr_0.9fr] overflow-hidden rounded-card border border-line bg-surface">
      <span
        aria-hidden
        className="pointer-events-none absolute -bottom-32 left-1/3 size-80 rounded-full bg-accent opacity-25 blur-3xl"
      />
      <div className="relative flex flex-col justify-center gap-4 p-5 md:gap-5 md:p-12">
        <h1 className="font-heading text-[30px] leading-[1.1] font-semibold break-words md:text-[56px]">
          {title}
        </h1>
        <p className="max-w-md text-muted md:text-lg">{sub}</p>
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
    <CardMedia
      product={product}
      frame="rounded-control"
      box="aspect-square"
      badges="left-2 top-2"
    />
    <div className="flex flex-1 flex-col gap-1.5 px-1">
      <CardTitle product={product} className="font-heading leading-snug font-semibold" />
      <CardRating rating={product.rating} />
      <CardPrice product={product} className="font-heading text-xl font-bold" />
      <CardBuy product={product} action={action} labels={labels} />
    </div>
  </article>
)

export const CategoryNav: Slots['CategoryNav'] = (p) => (
  <ThemeChips
    {...p}
    chip="rounded-full border border-line bg-surface px-5 font-medium aria-[current=page]:border-accent aria-[current=page]:bg-accent-tint"
  />
)

export const Footer: Slots['Footer'] = (p) => (
  <ThemeFooter
    {...p}
    skin={{
      root: 'border-t border-line bg-surface',
      dim: 'text-muted',
      line: 'border-line',
      pill: 'border border-line bg-soft',
    }}
  />
)
