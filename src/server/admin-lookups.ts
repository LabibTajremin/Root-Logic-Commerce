import type { AdminLookups } from '@/modules/ai'
import type { Catalog } from '@/modules/catalog'
import type { Insights } from '@/modules/insights'
import { orderStatuses, type Orders } from '@/modules/orders'
import { formatMoney } from '@/modules/shared'
import type { SiteSettings } from '@/modules/site-settings'
import type { Stock } from '@/modules/stock'

/** I5: what the owner's assistant may read, and how a confirmed proposal is carried out. */
export const createAdminLookups = ({
  catalog,
  orders,
  insights,
  stock,
  settings,
}: {
  catalog: Catalog
  orders: Orders
  insights: Insights
  stock: Stock
  settings: (storeId: string) => ReturnType<SiteSettings['get']>
}): AdminLookups => {
  const money = async (storeId: string, minor: number) =>
    formatMoney(minor, { currency: (await settings(storeId)).business.currency })
  return {
    shopName: async (storeId) => (await settings(storeId)).design.brand.name,
    money,
    async sales(storeId, range) {
      const { summary: s, top } = await insights.report(storeId, range)
      const m = (n: number) => money(storeId, n)
      return {
        summary: [
          ['Orders placed', s.ordersPlaced],
          ['Orders delivered', s.ordersDelivered],
          ['Sales (delivered)', await m(s.revenue)],
          ['Gross profit', await m(s.grossProfit)],
          ['Average order', await m(s.aov)],
          ['Visitors', s.visitors],
        ],
        top: await Promise.all(
          top.map(
            async (p) => [p.name, p.quantity, await m(p.revenue)] as [string, number, string],
          ),
        ),
      }
    },
    lowStock: async (storeId) =>
      (await stock.lowStock(storeId)).map((p) => ({ name: p.name, stock: p.stock })),
    async orders(storeId, status) {
      const { rows } = await orders.listOrders(storeId, {
        status: orderStatuses.find((s) => s === status),
        limit: 20,
      })
      return Promise.all(
        rows.map(async (o) => ({
          id: o.id,
          no: o.orderNo,
          status: o.status,
          name: o.shipName,
          total: await money(storeId, o.total),
        })),
      )
    },
    async orderByNo(storeId, no) {
      const { rows } = await orders.listOrders(storeId, { search: String(no), limit: 5 })
      const o = rows.find((r) => r.orderNo === no)
      return o ? { id: o.id, no: o.orderNo, status: o.status } : null
    },
    async product(storeId, slug) {
      const p = await catalog.getProductBySlug(storeId, slug)
      return (
        p && {
          id: p.id,
          name: p.name,
          price: p.price,
          stock: p.stock,
          priceText: await money(storeId, p.price),
        }
      )
    },
    async run(storeId, actorId, a) {
      if (a.kind === 'order_status') {
        // In order, so a refused move (e.g. a delivered order) stops before the rest.
        // The tool only proposes known statuses.
        const to = orderStatuses.find((s) => s === a.status)!
        for (const o of a.orders)
          await orders.changeStatus(storeId, o.id, to, actorId, a.note || 'AI assistant')
      } else if (a.kind === 'stock_adjust') {
        await stock.adjustStock(storeId, a.productId, { delta: a.delta, note: a.note }, actorId)
      } else {
        const p = (await catalog.getProduct(storeId, a.productId))!
        await catalog.updateProduct(storeId, p.id, { ...p, price: a.to })
      }
    },
  }
}
