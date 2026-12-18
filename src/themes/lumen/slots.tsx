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

// Figma page 10 · Lumen: black velvet and gold, spaced serif caps, hairline-framed chips.

export const Header: Slots['Header'] = (p) => (
  <ThemeHeader
    {...p}
    look={{
      bar: 'border-b border-line',
      brand: 'font-heading text-[30px] text-accent-ink',
      mark: 'border border-accent text-accent-ink',
      nav: 'justify-center-safe gap-10 tracking-wide',
    }}
  />
)

// The jewellery photo across the page, a centred gold-ruled title over a dark veil.
export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="relative w-full">
    <HeroPhoto src={hero} className="absolute inset-0" sizes="100vw" />
    <span aria-hidden className="absolute inset-0 bg-bg/70" />
    <div className="relative mx-auto flex min-h-[380px] max-w-3xl flex-col items-center justify-center gap-5 px-4 py-12 text-center md:min-h-[460px]">
      <span aria-hidden className="h-px w-40 bg-accent" />
      <h1 className="font-heading text-[38px] leading-[1.1] tracking-[0.12em] break-words uppercase md:text-[64px]">
        {title}
      </h1>
      <p className="text-sm tracking-[0.25em] uppercase">{sub}</p>
      <div>{cta}</div>
    </div>
  </section>
)

export const ProductCard: Slots['ProductCard'] = ({ product, action, labels }) => (
  <article className="rlc-card relative flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface">
    <CardMedia product={product} frame="" box="aspect-[4/3]" badges="left-2 top-2" />
    <div className="flex flex-1 flex-col gap-1.5 p-3">
      <CardTitle product={product} className="leading-snug" />
      <CardRating rating={product.rating} />
      <CardPrice product={product} className="font-semibold" />
      <CardBuy product={product} action={action} labels={labels} />
    </div>
  </article>
)

export const CategoryNav: Slots['CategoryNav'] = (p) => (
  <ThemeChips
    {...p}
    chip="justify-center rounded-control border border-line px-6 font-medium aria-[current=page]:border-accent aria-[current=page]:text-accent-ink md:min-w-28"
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
