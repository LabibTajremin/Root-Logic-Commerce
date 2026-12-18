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

// Figma page 05 · Bloom: blush panels, plum serif wordmark, soft round chips.

export const Header: Slots['Header'] = (p) => (
  <ThemeHeader
    {...p}
    look={{
      bar: 'border-b border-line',
      brand: 'font-heading text-[30px] text-accent-ink',
      mark: 'rounded-full bg-button text-button-text',
      nav: '',
    }}
  />
)

// Rounded blush panel: serif headline left, the product flat-lay on the right.
export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="mx-auto w-full max-w-6xl px-4 pt-4">
    <div className="grid grid-cols-[1.1fr_0.9fr] overflow-hidden rounded-card bg-accent-tint">
      <div className="flex flex-col justify-center gap-4 p-5 md:gap-5 md:p-14">
        <h1 className="font-heading text-[32px] leading-[1.1] break-words text-accent-ink md:text-[60px]">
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
  <article className="rlc-card relative flex h-full flex-col gap-3 rounded-card bg-surface p-3">
    <CardMedia product={product} frame="rounded-card" box="aspect-[4/3]" badges="left-3 top-3" />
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
      root: 'bg-soft',
      dim: 'text-muted',
      line: 'border-line',
      pill: 'bg-surface',
    }}
  />
)
