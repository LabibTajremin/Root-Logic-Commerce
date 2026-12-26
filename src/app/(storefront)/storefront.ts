import { cookies } from 'next/headers'
import { cache } from 'react'
import { translate } from '@/i18n'
import { cardBadges, stockLeft, type Product } from '@/modules/catalog'
import { flashLive, flashPrice } from '@/modules/deals'
import { formatMoney } from '@/modules/shared'
import { runtime } from '@/server/runtime'
import { PREVIEW_COOKIE, readPreview, THEME_PREVIEW_COOKIE } from '@/server/preview'
import { currentLocale, currentSettings, currentStore } from '@/server/request'
import { layoutOf, presetLayout, previewPreset } from '@/sections/registry'
import type { MediaRow } from '@/modules/media'
import type { FeatureId } from '@/modules/plans'
import { brandImages, switchTheme } from '@/modules/site-settings'
import { knownTheme, loadTheme, type ImageView, type ProductView } from '@/themes'

/** Everything a storefront page needs for the store resolved from the Host header. */
export const storefront = cache(async () => {
  const [store, locale, settings, { container, config }, jar] = await Promise.all([
    currentStore(),
    currentLocale(),
    currentSettings(),
    runtime(),
    cookies(),
  ])
  const { business, layout } = settings
  // Owner-only layout preview: a cookie signed for this store, set from the layout gallery.
  const preview = previewPreset(
    readPreview(config.authSecret, store.id, jar.get(PREVIEW_COOKIE)?.value),
  )
  // Owner-only theme preview (Admin → Design): the published design shown through another theme.
  const themePreview = knownTheme(
    readPreview(config.authSecret, store.id, jar.get(THEME_PREVIEW_COOKIE)?.value),
  )
  const [theme, categories, unbranded, features] = await Promise.all([
    loadTheme(themePreview ?? settings.design.themeId),
    container.catalog.listCategories(store.id),
    container.plans.has(store.id, 'removeBranding'),
    container.features.list(store.id),
  ])
  const design = themePreview
    ? switchTheme(settings.design, theme.id, theme.defaults)
    : settings.design
  const active = new Set(features.filter((f) => f.active).map((f) => f.id))
  const t = (k: string, v?: Record<string, string | number>) =>
    translate(locale, k, v, business.texts[locale])
  const moneyFormat = { banglaDigits: business.banglaDigits, currency: business.currency }
  const money = (minor: number) => formatMoney(minor, moneyFormat)
  const image = (m: MediaRow): ImageView => ({ src: `/api/media/${m.id}`, color: m.dominantColor })
  // B11: while the sale runs (and its module is on) listed products show their sale price.
  const now = new Date()
  const sale =
    active.has('flashSales') && flashLive(business.flashSale, now) ? business.flashSale : null
  const sold = sale ? await container.orders.flashSold(store.id, sale) : new Map<string, number>()
  /** What one unit costs right now. */
  const priceOf = (p: { id: string; price: number }) =>
    flashPrice(sale, p.id, p.price, now, sold.get(p.id)) ?? p.price
  /** Every product's images in order, for the given products. */
  const imagesOf = async (products: Product[]) => {
    const rows = await container.media.forProducts(
      store.id,
      products.map((p) => p.id),
    )
    const by = new Map<string, ImageView[]>(products.map((p) => [p.id, []]))
    for (const r of rows) by.get(r.productId)!.push({ ...image(r.media), option: r.optionValue })
    return by
  }
  const view = (
    p: Product,
    images: ImageView[],
    rating: { average: number; count: number } | null,
  ): ProductView => {
    const price = priceOf(p)
    // On sale, the usual price becomes the crossed-out one.
    const was = price < p.price ? (p.compareAtPrice ?? p.price) : p.compareAtPrice
    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      price: money(price),
      compareAt: was === null ? null : money(was),
      badges: [
        ...(price < p.price ? [{ text: t('flash.badge'), tone: 'accent' as const }] : []),
        ...cardBadges({ ...p, price, compareAtPrice: was }, (pct) => t('shop.save', { pct })),
      ],
      left: stockLeft(p, business.showStockLeft),
      // A13: a pre-order product stays buyable at 0 stock.
      inStock: p.stock > 0 || (p.preOrder && active.has('preOrder')),
      image: images[0] ?? null,
      rating: rating && {
        ...rating,
        label: t('reviews.summary', { avg: rating.average, n: rating.count }),
      },
    }
  }
  const live = categories.filter((c) => !c.archived)
  return {
    store: {
      ...store,
      name: design.brand.name,
      showName: design.brand.showName,
      ...brandImages(design),
    },
    locale,
    design,
    business,
    moneyFormat,
    /** Is this module switched on (J5) for the store? */
    on: (id: FeatureId) => active.has(id),
    layout: preview ? presetLayout(preview) : layoutOf(layout),
    preview,
    themePreview: themePreview && theme.name,
    theme,
    t,
    money,
    view,
    priceOf,
    sale,
    imagesOf,
    credit: !unbranded,
    categories: live.filter((c) => !c.parentId).map((c) => ({ name: c.name, slug: c.slug })),
    allCategories: live,
    catalog: container.catalog,
    pages: container.pages,
    blog: container.blog,
    landing: container.landing,
    orders: container.orders,
    drafts: container.drafts,
    reviews: container.reviews,
    otp: container.otp,
    fraud: container.fraud,
    promotions: container.promotions,
    reels: container.reels,
    newsletter: container.newsletter,
    limits: container.limits,
  }
})
