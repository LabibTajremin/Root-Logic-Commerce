import { describe, expect, it } from 'vitest'
import { activeHref, adminMenu, isAdminMode, menuGroups } from './menu'

describe('admin menu', () => {
  it('Simple shows the everyday screens; Pro shows every screen', () => {
    const hrefs = (m: ReturnType<typeof adminMenu>) => m.flatMap((g) => g.items.map((i) => i.href))
    expect(hrefs(adminMenu('simple'))).toEqual([
      '/admin',
      '/admin/orders',
      '/admin/couriers',
      '/admin/store#delivery-charge',
      '/admin/orders/incomplete',
      '/admin/follow-ups',
      '/admin/customers',
      '/admin/products',
      '/admin/categories',
      '/admin/stock',
      '/admin/purchases',
      '/admin/promotions',
      '/admin/logo',
      '/admin/design',
      '/admin/design#footerStyle',
      '/admin/layouts',
      '/admin/reels',
      '/admin/texts',
      '/admin/store#order-buttons',
      '/admin/coupons',
      '/admin/flash-sale',
      '/admin/store',
      '/admin/messages',
      '/admin/help',
    ])
    expect(hrefs(adminMenu('pro'))).toEqual(menuGroups.flatMap((g) => g.items.map((i) => i.href)))
    expect(isAdminMode('pro')).toBe(true)
    expect(isAdminMode('x')).toBe(false)
  })
  it('marks one item: the closest to the page, and the dashboard only on itself', () => {
    const hrefs = ['/admin', '/admin/tracking', '/admin/tracking/report', '/admin/products']
    expect(activeHref('/admin', hrefs)).toBe('/admin')
    expect(activeHref('/admin/tracking/report', hrefs)).toBe('/admin/tracking/report')
    expect(activeHref('/admin/products/1', hrefs)).toBe('/admin/products')
    expect(activeHref('/admin/more', hrefs)).toBeUndefined()
  })
})
