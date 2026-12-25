import { searchProducts, type Catalog, type Product } from '@/modules/catalog'
import type { Knowledge, ShopLookups } from '@/modules/ai'
import type { Orders } from '@/modules/orders'
import type { Features } from '@/modules/plans'
import { formatMoney } from '@/modules/shared'
import type { SiteSettings } from '@/modules/site-settings'
import { activeModules, shopRulesOf, zoneFor } from './shop-rules'

/** I1: what the shop chat may look up — public shop data only (no cost prices). */
export const createShopLookups = ({
  catalog,
  orders,
  knowledge,
  settings,
  features,
}: {
  catalog: Catalog
  orders: Orders
  knowledge: Knowledge
  features: Features
  settings: (storeId: string) => ReturnType<SiteSettings['get']>
}): ShopLookups => {
  const money = async (storeId: string) => {
    const { business } = await settings(storeId)
    return (minor: number) => formatMoney(minor, { currency: business.currency })
  }
  const view = (p: Product, m: (n: number) => string) => ({
    id: p.id,
    slug: p.slug,
    name: p.name,
    price: p.price,
    priceText: m(p.price),
    stock: p.stock,
    plain: p.options.length === 0,
  })
  return {
    async facts(storeId) {
      const { business, design } = await settings(storeId)
      return {
        name: design.brand.name,
        currency: business.currency,
        phone: business.contact.phone,
        whatsapp: business.contact.whatsapp,
      }
    },
    knowledge: (storeId) => knowledge.text(storeId),
    async search(storeId, query) {
      const [active, categories, brands, m] = await Promise.all([
        catalog.listProducts(storeId, { status: 'active' }),
        catalog.listCategories(storeId),
        catalog.listBrands(storeId),
        money(storeId),
      ])
      const searchable = active.map((p) => ({
        ...p,
        keywords: [
          categories.find((c) => c.id === p.categoryId)?.name,
          brands.find((b) => b.id === p.brandId)?.name,
        ].filter((k): k is string => !!k),
      }))
      return searchProducts(searchable, query).map((p) => view(p, m))
    },
    async product(storeId, slug) {
      const p = await catalog.getProductBySlug(storeId, slug)
      if (!p || p.status !== 'active') return null
      return {
        ...view(p, await money(storeId)),
        description: p.description.slice(0, 1500),
        options: p.options.map((o) => `${o.name}: ${o.values.join(', ')}`),
      }
    },
    async delivery(storeId) {
      const [{ business }, m] = await Promise.all([settings(storeId), money(storeId)])
      const free = business.freeShipping.minSubtotal
      return {
        zones: business.deliveryZones.map((z) => ({
          id: z.id,
          label: z.label,
          charge: m(z.charge),
        })),
        freeAbove: free === null ? null : m(free),
      }
    },
    async quote(storeId, draft, cart) {
      const [{ business }, list, m] = await Promise.all([
        settings(storeId),
        features.list(storeId),
        money(storeId),
      ])
      const zoneId = zoneFor(business, draft.district)
      const q = await orders.quote(
        storeId,
        { ...draft, zoneId, items: cart },
        shopRulesOf(business, activeModules(list)),
      )
      const names = await Promise.all(cart.map((l) => catalog.getProduct(storeId, l.productId)))
      return {
        // quote() refused any line it could not sell, so every product is here.
        lines: cart.map((l, i) => ({ name: names[i]!.name, qty: l.quantity })),
        zone: business.deliveryZones.find((z) => z.id === zoneId)!.label,
        delivery: m(q.deliveryCharge),
        total: m(q.total),
      }
    },
    async track(storeId, orderNo, phone) {
      const [o, m] = await Promise.all([orders.trackOrder(storeId, orderNo, phone), money(storeId)])
      return o && { status: o.status, total: m(o.total) }
    },
  }
}
