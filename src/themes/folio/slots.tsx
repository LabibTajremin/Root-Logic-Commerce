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

// Figma page 08 · Folio: paper and ink blue, a ruled notebook-page hero, outlined chips.

export const Header: Slots['Header'] = (p) => (
  <ThemeHeader
    {...p}
    look={{
      bar: 'border-b border-line',
      brand: 'font-heading text-[30px] font-semibold text-accent-ink',
      mark: 'rounded-control bg-button text-button-text',
      nav: '',
    }}
  />
)

// A notebook page: margin rule on the left, faint lines, the book photo on the right.
export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="mx-auto w-full max-w-6xl px-4 pt-4">
    <div className="grid grid-cols-[1.1fr_0.9fr] overflow-hidden rounded-card border border-line bg-surface">
      <div className="flex flex-col justify-center gap-4 border-s-2 border-accent-tint bg-[repeating-linear-gradient(to_bottom,transparent_0_31px,var(--color-line)_31px_32px)] p-5 md:ms-8 md:gap-5 md:p-12">
        <h1 className="font-heading text-[32px] leading-[1.1] font-semibold break-words text-accent-ink md:text-[56px]">
          {title}
        </h1>
        <p className="max-w-md md:text-lg">{sub}</p>
        <div>{cta}</div>
      </div>
      <HeroPhoto
        src={hero}
        className="relative min-h-60 md:min-h-[380px]"
        sizes="(min-width: 768px) 40vw, 45vw"
      />
    </div>
  </section>
)

export const ProductCard: Slots['ProductCard'] = ({ product, action, labels }) => (
  <article className="rlc-card relative flex h-full flex-col gap-3 rounded-card border border-line bg-surface p-3">
    <CardMedia product={product} frame="rounded-control" box="aspect-[4/5]" badges="left-2 top-2" />
    <div className="flex flex-1 flex-col gap-1.5 px-1">
      <CardTitle product={product} className="font-heading text-lg leading-snug font-semibold" />
      <CardRating rating={product.rating} />
      <CardPrice product={product} className="text-lg font-bold" />
      <CardBuy product={product} action={action} labels={labels} />
    </div>
  </article>
)

export const CategoryNav: Slots['CategoryNav'] = (p) => (
  <ThemeChips
    {...p}
    chip="rounded-full border border-line bg-surface px-5 font-medium aria-[current=page]:border-accent aria-[current=page]:bg-accent-tint aria-[current=page]:text-accent-ink"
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
