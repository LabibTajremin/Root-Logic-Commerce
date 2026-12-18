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

// Figma page 06 · Tiny: sunny cream, chunky rounded type, orange wordmark, violet buttons.

export const Header: Slots['Header'] = (p) => (
  <ThemeHeader
    {...p}
    look={{
      bar: '',
      brand: 'font-heading text-[30px] font-black text-accent-ink',
      mark: 'rounded-full bg-button text-button-text',
      nav: 'font-semibold',
    }}
  />
)

// Sunny rounded panel: big friendly headline left, the toy photo on the right.
export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="mx-auto w-full max-w-6xl px-4 pt-4">
    <div className="relative grid grid-cols-[1.1fr_0.9fr] overflow-hidden rounded-card bg-soft">
      <span aria-hidden className="absolute -top-10 left-1/3 size-40 rounded-full bg-accent-tint" />
      <div className="relative flex flex-col justify-center gap-4 p-5 md:gap-5 md:p-12">
        <h1 className="font-heading text-[32px] leading-[1.1] font-black break-words md:text-[58px]">
          {title}
        </h1>
        <p className="max-w-md text-muted md:text-lg">{sub}</p>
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
  <article className="rlc-card relative flex h-full flex-col gap-3 rounded-card bg-surface p-3 shadow-md">
    <CardMedia product={product} frame="rounded-card" box="aspect-[4/3]" badges="left-3 top-3" />
    <div className="flex flex-1 flex-col gap-1.5 px-1">
      <CardTitle product={product} className="font-heading text-lg leading-snug font-extrabold" />
      <CardRating rating={product.rating} />
      <CardPrice product={product} className="text-xl font-black" />
      <CardBuy product={product} action={action} labels={labels} />
    </div>
  </article>
)

export const CategoryNav: Slots['CategoryNav'] = (p) => (
  <ThemeChips
    {...p}
    chip="rounded-full bg-accent-tint ps-2 pe-5 font-semibold aria-[current=page]:bg-button aria-[current=page]:text-button-text"
    bubble="size-8 rounded-full bg-surface text-accent-ink font-black"
  />
)

export const Footer: Slots['Footer'] = (p) => (
  <ThemeFooter
    {...p}
    skin={{
      root: 'bg-soft',
      dim: 'text-muted',
      line: 'border-line',
      pill: 'rounded-full bg-surface',
    }}
  />
)
