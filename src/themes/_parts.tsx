import Image, { type StaticImageData } from 'next/image'
import Link from 'next/link'
import type { ComponentProps, ReactNode } from 'react'
import { BrandLogo } from '@/ui/brand-logo'
import { CardRating, ProductBadges, StockLeft } from '@/ui/product-badges'
import { ProductImage } from '@/ui/product-image'
import type { ProductView, Slots, StoreView } from './_contract'

// Building blocks shared by the industry themes: the logic lives here once, and each theme
// passes only the classes that give it the look of its Figma page.

export const initial = (name: string) => name.trim().charAt(0).toUpperCase()

/** Duplicate of the title link: hidden from AT and tab order to avoid a nameless link. */
export const CardMedia = ({
  product,
  frame,
  box,
  badges,
}: {
  product: ProductView
  /** Classes on the link around the picture (rounding, border). */
  frame: string
  /** Classes on the fixed-ratio picture box. */
  box: string
  /** Where the badges sit. */
  badges: string
}) => (
  <Link
    href={`/p/${product.slug}`}
    aria-hidden
    tabIndex={-1}
    className={`relative z-10 block overflow-hidden ${frame}`}
  >
    <span
      className={`rlc-media relative flex items-center justify-center bg-soft font-heading text-5xl text-muted ${box}`}
    >
      {product.image ? (
        <ProductImage image={product.image} sizes="(min-width: 768px) 25vw, 50vw" />
      ) : (
        initial(product.name)
      )}
    </span>
    <ProductBadges badges={product.badges} className={`absolute ${badges}`} />
  </Link>
)

export const CardTitle = ({ product, className }: { product: ProductView; className: string }) => (
  <Link href={`/p/${product.slug}`} className={`after:absolute after:inset-0 ${className}`}>
    {product.name}
  </Link>
)

export const CardPrice = ({ product, className }: { product: ProductView; className: string }) => (
  <p className="flex flex-wrap items-baseline gap-2">
    <span className={className}>{product.price}</span>
    {product.compareAt && <s className="text-sm text-muted">{product.compareAt}</s>}
  </p>
)

export { CardRating }

/** Low-stock note, then the add button or "sold out". */
export const CardBuy = ({
  product,
  action,
  labels,
}: {
  product: ProductView
  action: ReactNode
  labels: { soldOut: string; left: string }
}) => (
  <div className="mt-auto">
    <StockLeft n={product.left} label={labels.left} />
    {product.inStock ? (
      <div className="relative z-10">{action}</div>
    ) : (
      <p className="rlc-note" data-tone="danger">
        {labels.soldOut}
      </p>
    )}
  </div>
)

/** Home link: the owner's logo, else the shop name as a wordmark (a monogram if the name is hidden). */
export const Brand = ({
  store,
  className,
  mark,
}: {
  store: StoreView
  className: string
  /** Classes on the monogram square shown when there's no logo and no visible name. */
  mark: string
}) => (
  <Link
    data-show-name={String(store.showName)}
    href="/"
    className={`flex min-h-11 shrink-0 items-center gap-2 ${className}`}
  >
    <BrandLogo
      src={store.logo}
      fallback={
        !store.showName && (
          <span aria-hidden className={`inline-flex size-9 items-center justify-center ${mark}`}>
            {initial(store.name)}
          </span>
        )
      }
    />
    <span className="rlc-brand-name">{store.name}</span>
  </Link>
)

export type HeaderLook = { bar: string; brand: string; mark: string; nav: string }

/** Logo, category links, then the shop's actions (search, cart, menu) on the right. */
export const ThemeHeader = ({
  store,
  categories,
  actions,
  look,
}: ComponentProps<Slots['Header']> & { look: HeaderLook }) => (
  <header className={`rlc-header sticky top-0 z-20 bg-header text-header-text ${look.bar}`}>
    <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-2 lg:gap-8">
      <Brand store={store} className={look.brand} mark={look.mark} />
      <nav
        aria-label="Categories"
        className={`hidden min-w-0 flex-1 gap-6 overflow-x-auto text-sm whitespace-nowrap md:flex ${look.nav}`}
      >
        {categories.map((c) => (
          <Link key={c.slug} href={`/c/${c.slug}`} className="py-3">
            {c.name}
          </Link>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-1 md:ml-0">{actions}</div>
    </div>
  </header>
)

export type FooterSkin = {
  /** Background and text colour of the whole footer. */
  root: string
  /** Secondary text (tagline, links, copyright). */
  dim: string
  /** Dividers. */
  line: string
  /** The payment-method chips. */
  pill: string
}

// bKash and Nagad keep their own brand colours, as on every Figma page; only the dot carries
// it, so the chip text stays at the theme's contrast.
const payDots: Record<string, string> = { bKash: 'bg-[#E2136E]', Nagad: 'bg-[#F7941D]' }

/** Brand and tagline, shop and help links, payment chips, then the copyright bar. */
export const ThemeFooter = ({
  store,
  categories,
  text,
  credit,
  labels,
  pages,
  look,
  skin,
}: ComponentProps<Slots['Footer']> & { skin: FooterSkin }) => (
  // The preset (classic / centered / minimal) is a data-* hook styled in globals.css.
  <footer data-footer={look.style} className={`mt-16 ${skin.root}`}>
    <div className="rlc-footer-grid mx-auto grid max-w-6xl gap-8 px-4 py-10 md:grid-cols-[2fr_1fr_1fr]">
      <div className="flex flex-col gap-2">
        <BrandLogo src={store.footerLogo} fallback={null} />
        <p className="font-heading text-2xl">{store.name}</p>
        {text && <p className={`max-w-xs text-sm ${skin.dim}`}>{text}</p>}
      </div>
      {look.show.categories && (
        <nav aria-label={labels.shop} className="flex flex-col gap-2 text-sm">
          <p className="font-semibold">{labels.shop}</p>
          {categories.map((c) => (
            <Link key={c.slug} href={`/c/${c.slug}`} className={skin.dim}>
              {c.name}
            </Link>
          ))}
        </nav>
      )}
      {look.show.help && (
        <nav aria-label={labels.help} className="flex flex-col gap-2 text-sm">
          <p className="font-semibold">{labels.help}</p>
          <Link href="/track" className={skin.dim}>
            {labels.track}
          </Link>
          <Link href="/search" className={skin.dim}>
            {labels.search}
          </Link>
          {pages.map((p) => (
            <Link key={p.slug} href={`/page/${p.slug}`} className={skin.dim}>
              {p.title}
            </Link>
          ))}
        </nav>
      )}
    </div>
    {look.show.payments && (
      <p
        data-testid="footer-payments"
        className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 pb-6 text-xs md:justify-end"
      >
        <span className={skin.dim}>{labels.payWith}</span>
        {['bKash', 'Nagad', 'cod'].map((m) => (
          <span
            key={m}
            className={`inline-flex items-center gap-1.5 rounded-control px-3 py-1.5 font-semibold ${skin.pill}`}
          >
            {m in payDots && <span aria-hidden className={`size-2.5 rounded-full ${payDots[m]}`} />}
            {m === 'cod' ? labels.codShort : m}
          </span>
        ))}
      </p>
    )}
    <div
      className={`mx-auto flex max-w-6xl flex-wrap justify-between gap-2 border-t px-4 py-5 text-sm ${skin.line} ${skin.dim}`}
    >
      <span>
        © {new Date().getFullYear()} {store.name}
      </span>
      {credit && <span>Powered by © Root Logic Lab</span>}
    </div>
  </footer>
)

/** Category chips; `bubble` adds a round initial in front, where the Figma page shows an icon. */
export const ThemeChips = ({
  categories,
  active,
  allLabel,
  chip,
  bubble,
}: ComponentProps<Slots['CategoryNav']> & { chip: string; bubble?: string }) => (
  // The fading edge tells phone shoppers the row scrolls; the end padding lets the last chip clear it.
  <nav
    aria-label={allLabel}
    className="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 pe-12 [mask-image:linear-gradient(to_right,#000_80%,transparent)] md:pe-4 md:[mask-image:none]"
  >
    {[{ name: allLabel, slug: '' }, ...categories].map((c) => (
      <Link
        key={c.slug}
        href={c.slug ? `/c/${c.slug}` : '/search'}
        aria-current={c.slug === (active ?? '') ? 'page' : undefined}
        className={`flex min-h-11 shrink-0 items-center gap-2 text-sm ${chip}`}
      >
        {bubble && (
          <span aria-hidden className={`flex items-center justify-center font-heading ${bubble}`}>
            {initial(c.name)}
          </span>
        )}
        {c.name}
      </Link>
    ))}
  </nav>
)

/** The theme's Figma AI hero photo; decorative, so it carries no alt. It is the page's LCP. */
export const HeroPhoto = ({
  src,
  className,
  sizes,
}: {
  src: StaticImageData
  className: string
  sizes: string
}) => (
  <span aria-hidden className={`block overflow-hidden ${className}`}>
    <Image
      src={src}
      alt=""
      fill
      sizes={sizes}
      // Shipped pre-sized WebP inside the theme folder: no media variants to pick from.
      unoptimized
      priority
      fetchPriority="high"
      className="object-cover"
    />
  </span>
)
