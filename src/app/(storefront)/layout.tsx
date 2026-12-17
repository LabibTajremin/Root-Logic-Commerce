import { TrustStrip } from './trust-strip'
import type { Metadata } from 'next'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { brandImages, toCssVars } from '@/modules/site-settings'
import { themeCss } from '@/themes'
import { Icon } from '@/ui/icon'
import { LangToggle } from '@/ui/lang-toggle'
import { trackingPlan } from '@/modules/tracking'
import type { Business } from '@/modules/site-settings'
import { Analytics } from './analytics'
import { Popups } from './popups'
import { SocialProof } from './social-proof'
import { AnnouncementBar } from './announcement-bar'
import { BottomNav } from './bottom-nav'
import { CartButton, CartDrawer } from './cart-drawer'
import { HelpBubble } from './help-bubble'
import { MobileMenu } from './mobile-menu'
import { RegisterSw } from './register-sw'
import { RefCapture } from './ref-capture'
import { WishlistLink } from './wishlist-buttons'
import { helpLinks } from './help-links'
import { CHAT_HASH, ShopChat } from './shop-chat'
import { MiniCart } from './mini-cart'
import { exitPreview, exitThemePreview } from './preview-actions'
import { origin } from './origin'
import { storefront } from './storefront'

/** H1/H2/H3: what the browser loads — no pixel script when GTM (or nobody) sends for Meta. */
const tagsOf = (b: Business) => {
  const plan = trackingPlan(b.tracking)
  return {
    ga4: [b.ga4MeasurementId, ...b.tracking.ga4Extra].filter((x): x is string => !!x),
    gtm: b.tracking.gtm,
    metaPixels: plan.metaPixels,
    tiktok: plan.tiktokPixel,
    clarity: b.tracking.clarity,
  }
}

export const generateMetadata = async (): Promise<Metadata> => {
  const { store, business, design, t, on } = await storefront()
  const tr = business.tracking
  return {
    // H1/H3: domain verification for Meta Business and Search Console.
    verification: {
      ...(tr.searchConsole && { google: tr.searchConsole }),
      ...(tr.meta.domainVerification && {
        other: { 'facebook-domain-verification': tr.meta.domainVerification },
      }),
    },
    icons: { icon: brandImages(design).favicon },
    // J6: installable as an app.
    ...(on('pwa') && { manifest: '/manifest.webmanifest' }),
    title: { default: store.name, template: business.seo.titleTemplate },
    // BUG-06: absolute share/canonical URLs and a large preview card when links are shared.
    metadataBase: new URL(await origin()),
    openGraph: { siteName: store.name, type: 'website' },
    twitter: { card: 'summary_large_image' },
    description:
      business.seo.metaDescription || `${store.name} — ${t('shop.delivery')}. ${t('shop.cod')}`,
  }
}

export default async function StorefrontLayout({ children }: { children: ReactNode }) {
  const {
    theme,
    design: d,
    store,
    categories,
    locale,
    business,
    moneyFormat,
    credit,
    preview,
    themePreview,
    pages,
    on,
    sale,
    catalog,
    money,
    priceOf,
    t,
  } = await storefront()
  const footerPages = (await pages.published(store.id)).filter((p) => p.inFooter)
  const newsletterLabels = {
    contact: t('newsletter.contact'),
    consent: t('newsletter.consent'),
    join: t('newsletter.join'),
    thanks: t('newsletter.thanks'),
  }
  const popupLabels = {
    ...newsletterLabels,
    close: t('common.close'),
    notNow: t('popups.notNow'),
    buy: t('popups.buy'),
    keepGoing: t('popups.keepGoing'),
  }
  // B8: switched-on popups; a product promo whose product left the shop is dropped.
  const popupViews = async () => {
    const live = business.popups.filter((p) => p.on)
    const products = new Map(
      (await catalog.listProducts(store.id, { status: 'active' }))
        .filter((p) => p.options.length === 0)
        .map((p) => [p.id, p]),
    )
    return live.flatMap((p) => {
      const product = p.productId ? products.get(p.productId) : undefined
      if (p.kind === 'product' && !product) return []
      return [
        {
          ...p,
          product: product
            ? {
                price: money(priceOf(product)),
                item: {
                  id: product.id,
                  productId: product.id,
                  variantId: null,
                  slug: product.slug,
                  name: product.name,
                  price: priceOf(product),
                },
              }
            : null,
        },
      ]
    })
  }
  const { Header, Footer } = theme.slots
  const help = helpLinks(business.contact, d.floating, t)
  const k = (keys: string[]) => Object.fromEntries(keys.map((x) => [x, t(`shop.${x}`)]))
  return (
    // Style switches are data-* hooks styled in globals.css; colors/fonts are CSS variables.
    <div
      data-card={d.style.card}
      data-hover={d.style.hover}
      data-motion={d.style.motion}
      data-sticky={String(d.header.sticky)}
      data-bottom-nav={String(on('bottomNav'))}
      id="top"
      className="flex min-h-dvh flex-col"
    >
      <style>{themeCss(theme, d.mode.base) + toCssVars(d)}</style>
      <div aria-hidden className="rlc-pattern" />
      {preview && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-center gap-3 bg-text px-4 py-2 text-sm text-bg"
        >
          <span>{t('layouts.previewBanner', { name: t(`layouts.preset.${preview}`) })}</span>
          <Link href="/admin/layouts" className="min-h-11 content-center font-semibold underline">
            {t('layouts.use')}
          </Link>
          <form action={exitPreview}>
            <button className="min-h-11 font-semibold underline">{t('layouts.exitPreview')}</button>
          </form>
        </div>
      )}
      {themePreview && (
        <div
          role="status"
          data-testid="theme-preview-banner"
          className="flex flex-wrap items-center justify-center gap-3 bg-text px-4 py-2 text-sm text-bg"
        >
          <span>{t('design.themePreviewBanner', { name: themePreview })}</span>
          <form action={exitThemePreview}>
            <button className="min-h-11 font-semibold underline">{t('layouts.exitPreview')}</button>
          </form>
        </div>
      )}
      {/* H5: data-chrome = the shop's frame a landing page can hide (contents keeps sticky intact). */}
      <div data-chrome className="contents">
        {on('announcement') && d.announcement.messages.length > 0 && (
          <AnnouncementBar
            a={d.announcement}
            label={t('shop.announcements')}
            close={t('common.close')}
          />
        )}
        <Header
          store={store}
          categories={categories}
          actions={
            <>
              {/* B11: the running sale, one tap away from every page. */}
              {sale && (
                <Link
                  href="/flash-sale"
                  data-testid="flash-button"
                  className="inline-flex min-h-11 shrink-0 items-center rounded-control bg-danger px-2.5 text-xs font-semibold whitespace-nowrap text-white sm:px-3 sm:text-sm"
                >
                  {t('flash.button')}
                </Link>
              )}
              {/* Wide screens get a search box in the header; phones search from the bottom nav. */}
              <form
                role="search"
                aria-label={t('shop.searchPlaceholder')}
                action="/search"
                className="hidden h-11 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm text-text lg:flex"
              >
                <Icon name="search" size={16} />
                <input
                  type="search"
                  name="q"
                  aria-label={t('shop.search')}
                  placeholder={t('shop.searchPlaceholder')}
                  className="w-44 bg-transparent outline-none placeholder:text-muted"
                />
              </form>
              {business.language.switcher && <LangToggle locale={locale} />}
              {on('wishlist') && <WishlistLink label={t('wishlist.title')} />}
              <span className="rlc-header-cart">
                <CartButton label={t('shop.cart')} />
              </span>
              <MobileMenu
                categories={categories}
                pages={footerPages}
                labels={{
                  menu: t('shop.menu'),
                  search: t('shop.searchPlaceholder'),
                  all: t('shop.all'),
                  track: t('shop.track'),
                }}
              />
            </>
          }
        />
      </div>
      {/* BUG-08: long unbroken names and queries wrap in the page and footer instead of pushing
          the page sideways. The header nav is left alone: it scrolls sideways, and wrapping
          there grew the sticky bar. */}
      <main id="main" className="flex-1 [overflow-wrap:anywhere]">
        {children}
      </main>
      <div data-chrome className="contents [overflow-wrap:anywhere]">
        {business.trust.footer && (
          <div className="mx-auto w-full max-w-6xl px-4 pb-6">
            <TrustStrip trust={business.trust} t={t} place="footer" />
          </div>
        )}
        <Footer
          store={store}
          categories={categories}
          text={d.footer.text}
          credit={credit}
          labels={k(['shop', 'help', 'track', 'search', 'payWith', 'codShort'])}
          pages={footerPages}
          look={d.footer}
        />
      </div>
      <CartDrawer
        labels={{
          ...k(['cart', 'cartEmpty', 'checkout', 'continue', 'subtotal', 'remove', 'qty']),
          close: t('common.cancel'),
          freeDelivery: t('shop.freeDelivery'),
          freeMore: t('shop.freeMore'),
        }}
        moneyFormat={moneyFormat}
        freeRule={business.freeShipping}
      />
      {on('helpBubble') && (
        <HelpBubble
          links={[
            // B9 + I1: the AI chat is the bubble's first choice when the shop has it.
            ...(on('aiChat') ? [{ href: CHAT_HASH, label: t('chat.ask') }] : []),
            ...help,
          ]}
          label={t('shop.help')}
          top={d.floating.top ? t('shop.backToTop') : null}
          side={d.floating.side}
        />
      )}
      {on('miniCart') && (
        <MiniCart
          labels={{
            region: t('shop.miniCart'),
            items: t('shop.miniCartItems'),
            view: t('shop.viewCart'),
          }}
          moneyFormat={moneyFormat}
        />
      )}
      <div data-chrome className="contents">
        {on('bottomNav') && (
          <BottomNav
            labels={{
              nav: t('shop.quickNav'),
              home: t('nav.home'),
              search: t('shop.search'),
              track: t('shop.track'),
              cart: t('shop.cart'),
            }}
            items={d.mobileNav}
          />
        )}
      </div>
      {on('popups') && <Popups popups={await popupViews()} labels={popupLabels} />}
      {on('socialProof') && (
        <SocialProof locale={locale} labels={{ text: t('proof.text'), close: t('common.close') }} />
      )}
      {on('aiChat') && (
        <ShopChat
          handoff={help}
          labels={{
            title: t('chat.title'),
            hello: t('chat.hello'),
            placeholder: t('chat.placeholder'),
            send: t('chat.send'),
            typing: t('chat.typing'),
            refused: t('chat.refused'),
            orderNow: t('chat.orderNow'),
            choose: t('chat.choose'),
            person: t('chat.person'),
            close: t('common.close'),
            chips: [t('chat.chipDelivery'), t('chat.chipCod'), t('chat.chipTrack')],
            order: {
              summary: t('chat.order.summary'),
              zone: t('chat.order.zone'),
              delivery: t('chat.order.delivery'),
              total: t('chat.order.total'),
              confirm: t('chat.order.confirm'),
              code: t('chat.order.code'),
              codeSent: t('chat.order.codeSent'),
              placing: t('chat.order.placing'),
            },
          }}
        />
      )}
      <Analytics tags={tagsOf(business)} />
      {on('pwa') && <RegisterSw />}
      {on('affiliates') && <RefCapture />}
    </div>
  )
}
