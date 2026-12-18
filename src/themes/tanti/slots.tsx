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

// Figma page 11 · Tanti: cream and alta red, a woven border under the hero, maroon footer.

export const Header: Slots['Header'] = (p) => (
  <ThemeHeader
    {...p}
    look={{
      bar: 'border-b border-line',
      brand: 'font-heading text-[32px] font-semibold text-accent-ink',
      mark: 'rounded-full bg-button text-button-text',
      nav: '',
    }}
  />
)

// Cream panel with the handloom photo; a woven stripe runs along its foot like a sari border.
export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="mx-auto w-full max-w-6xl px-4 pt-4">
    <div className="overflow-hidden rounded-card border border-line bg-soft">
      <div className="grid grid-cols-[1.1fr_0.9fr]">
        <div className="flex flex-col justify-center gap-4 p-5 md:gap-5 md:p-12">
          <h1 className="font-heading text-[32px] leading-[1.15] font-semibold break-words text-accent-ink md:text-[54px]">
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
      <span
        aria-hidden
        className="block h-3 bg-[repeating-linear-gradient(45deg,var(--color-accent)_0_6px,transparent_6px_12px)] opacity-60"
      />
    </div>
  </section>
)

export const ProductCard: Slots['ProductCard'] = ({ product, action, labels }) => (
  <article className="rlc-card relative flex h-full flex-col gap-3 rounded-card border border-line bg-surface p-2.5">
    <CardMedia product={product} frame="rounded-control" box="aspect-[4/3]" badges="left-2 top-2" />
    <div className="flex flex-1 flex-col gap-1.5 px-1">
      <CardTitle product={product} className="leading-snug font-semibold" />
      <CardRating rating={product.rating} />
      <CardPrice product={product} className="text-lg font-bold" />
      <CardBuy product={product} action={action} labels={labels} />
    </div>
  </article>
)

export const CategoryNav: Slots['CategoryNav'] = (p) => (
  <ThemeChips
    {...p}
    chip="rounded-full bg-surface ps-2 pe-5 font-medium aria-[current=page]:bg-accent-tint"
    bubble="size-8 rounded-full bg-accent-tint text-accent-ink"
  />
)

export const Footer: Slots['Footer'] = (p) => (
  <ThemeFooter
    {...p}
    skin={{
      root: 'bg-button text-button-text',
      dim: 'opacity-85',
      line: 'border-button-text/20',
      pill: 'bg-surface text-text',
    }}
  />
)
