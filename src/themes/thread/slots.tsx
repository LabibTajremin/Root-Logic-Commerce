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

// Figma page 01 · Thread: white bar, serif wordmark, black footer, square rust-accented chips.

export const Header: Slots['Header'] = (p) => (
  <ThemeHeader
    {...p}
    look={{
      bar: 'border-b border-line',
      brand: 'font-heading text-[26px] font-semibold',
      mark: 'bg-button text-button-text',
      nav: 'justify-center-safe gap-10',
    }}
  />
)

// Editorial split: serif headline on warm grey, the photo with a rust band beside it.
export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="w-full bg-soft">
    <div className="mx-auto grid max-w-6xl grid-cols-[1fr_0.85fr] md:grid-cols-2">
      <div className="flex flex-col justify-center gap-4 py-8 ps-4 pe-3 md:gap-5 md:py-16">
        <h1 className="font-heading text-[34px] leading-[1.08] break-words md:text-[72px] md:leading-[1.05]">
          {title}
        </h1>
        <p className="max-w-md text-muted md:text-lg">{sub}</p>
        <div>{cta}</div>
      </div>
      <div className="flex">
        <HeroPhoto
          src={hero}
          className="relative min-h-72 flex-1 md:min-h-[440px]"
          sizes="(min-width: 768px) 40vw, 45vw"
        />
        <span aria-hidden className="hidden w-28 bg-accent md:block lg:w-40" />
      </div>
    </div>
  </section>
)

export const ProductCard: Slots['ProductCard'] = ({ product, action, labels }) => (
  <article className="rlc-card relative flex h-full flex-col gap-3 bg-surface">
    <CardMedia product={product} frame="" box="aspect-[4/5]" badges="left-3 top-3" />
    <div className="flex flex-1 flex-col gap-1.5 px-1 pb-2">
      <CardTitle product={product} className="font-medium" />
      <CardRating rating={product.rating} />
      <CardPrice product={product} className="text-lg font-semibold" />
      <CardBuy product={product} action={action} labels={labels} />
    </div>
  </article>
)

export const CategoryNav: Slots['CategoryNav'] = (p) => (
  <ThemeChips
    {...p}
    chip="justify-center border border-line bg-surface px-6 font-medium aria-[current=page]:border-accent aria-[current=page]:bg-accent aria-[current=page]:text-button-text md:min-w-28"
  />
)

export const Footer: Slots['Footer'] = (p) => (
  <ThemeFooter
    {...p}
    skin={{
      root: 'bg-button text-button-text',
      dim: 'opacity-80',
      line: 'border-button-text/20',
      pill: 'bg-surface text-text',
    }}
  />
)
