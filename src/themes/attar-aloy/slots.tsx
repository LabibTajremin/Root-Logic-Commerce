import Link from 'next/link'
import { BrandLogo } from '@/ui/brand-logo'
import { CardRating, ProductBadges, StockLeft } from '@/ui/product-badges'
import { ProductImage } from '@/ui/product-image'
import type { Slots } from '../_contract'

// Airy, light and floral: centred thin-serif type, pill shapes and soft rose/plum tints.
export const Header: Slots['Header'] = ({ store, categories, actions }) => (
  <header className="rlc-header sticky top-0 z-20 bg-header text-header-text">
    {/* One row on wide screens (logo, menu, search, icons); the menu wraps below on tablets. */}
    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-4 py-2 lg:px-8">
      <Link
        data-show-name={String(store.showName)}
        href="/"
        className="flex min-h-11 min-w-0 items-center font-heading text-2xl font-light tracking-wide whitespace-nowrap md:text-3xl"
      >
        <BrandLogo src={store.logo} fallback={null} />
        <span className="rlc-brand-name truncate">{store.name}</span>
      </Link>
      <nav
        aria-label="Categories"
        className="order-last hidden w-full justify-center gap-1 text-sm md:flex lg:order-none lg:w-auto lg:flex-1 lg:justify-start"
      >
        {categories.map((c) => (
          <Link
            key={c.slug}
            href={`/c/${c.slug}`}
            className="rounded-full px-3 py-2.5 whitespace-nowrap hover:bg-soft"
          >
            {c.name}
          </Link>
        ))}
      </nav>
      <div className="flex shrink-0 items-center justify-end gap-1">{actions}</div>
    </div>
  </header>
)

export const Hero: Slots['Hero'] = ({ title, sub, cta }) => (
  <section className="relative mx-auto max-w-6xl overflow-hidden px-4 py-16 md:py-28">
    {/* Soft petals of colour behind the text: decorative only. */}
    <span
      aria-hidden
      className="absolute -left-16 top-6 size-64 rounded-full bg-accent-tint blur-3xl"
    />
    <span
      aria-hidden
      className="absolute -right-10 bottom-0 size-72 rounded-full bg-soft blur-3xl"
    />
    <div className="relative flex flex-col items-center gap-6 text-center">
      <h1 className="max-w-3xl font-heading text-5xl font-light leading-tight md:text-7xl">
        {title}
      </h1>
      <p className="max-w-xl text-lg text-muted">{sub}</p>
      {cta}
    </div>
  </section>
)

export const ProductCard: Slots['ProductCard'] = ({ product, action, labels }) => (
  // Figma "Editor's picks": photo to the card's edges, then left-aligned name, price and a
  // full-width button.
  <article className="rlc-card relative flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface shadow-sm">
    {/* Duplicate of the title link: hidden from AT and tab order to avoid a nameless link. */}
    <Link
      href={`/p/${product.slug}`}
      aria-hidden
      tabIndex={-1}
      className="relative z-10 block w-full overflow-hidden"
    >
      <span className="rlc-media relative flex aspect-square items-center justify-center bg-soft font-heading text-6xl font-light text-muted">
        {product.image ? (
          <ProductImage image={product.image} sizes="(min-width: 768px) 25vw, 50vw" />
        ) : (
          // BUG-13: a framed product name, never a bare letter, until the owner adds a photo.
          // Drawn from an attribute, so the name is not duplicated in the page text.
          <span
            data-name={product.name}
            className="m-4 flex size-[calc(100%-2rem)] items-center justify-center rounded-card border border-line px-3 text-center text-xl leading-tight [overflow-wrap:anywhere] before:content-[attr(data-name)]"
          />
        )}
      </span>
      <ProductBadges badges={product.badges} className="absolute left-3 top-3" />
    </Link>
    <div className="flex flex-1 flex-col gap-1.5 p-3 md:p-4">
      {/* Its ::after stretches over the card, so a click anywhere opens the product. */}
      <Link
        href={`/p/${product.slug}`}
        className="after:absolute after:inset-0 line-clamp-2 font-semibold leading-snug"
      >
        {product.name}
      </Link>
      <CardRating rating={product.rating} />
      <p className="flex flex-wrap items-baseline gap-2 font-semibold text-accent-ink">
        {product.price}
        {product.compareAt && <s className="text-sm font-normal text-muted">{product.compareAt}</s>}
      </p>
      <div className="mt-auto flex w-full flex-col gap-1 pt-2">
        <StockLeft n={product.left} label={labels.left} />
        {product.inStock ? (
          <div className="relative z-10">{action}</div>
        ) : (
          <p className="rlc-note" data-tone="danger">
            {labels.soldOut}
          </p>
        )}
      </div>
    </div>
  </article>
)
