import type { IconName } from '@/ui/icon'

export type MenuItem = { href: string; key: string; icon: IconName }
export type MenuGroup = { key: string; items: MenuItem[] }
export const adminModes = ['simple', 'pro'] as const
export type AdminMode = (typeof adminModes)[number]

/** Every admin screen, grouped by the job the owner came to do; the everyday ones come first. */
// A `#part` link opens a long page at the part owners look for by name.
export const menuGroups: MenuGroup[] = [
  {
    key: 'nav.group.home',
    items: [{ href: '/admin', key: 'nav.dashboard', icon: 'home' }],
  },
  {
    key: 'nav.group.orders',
    items: [
      { href: '/admin/orders', key: 'nav.allOrders', icon: 'receipt' },
      { href: '/admin/pos', key: 'nav.pos', icon: 'store' },
      { href: '/admin/fraud', key: 'nav.fraud', icon: 'lock' },
      { href: '/admin/auto-call', key: 'call.title', icon: 'phone' },
    ],
  },
  {
    key: 'nav.group.parcels',
    items: [
      { href: '/admin/couriers', key: 'nav.couriers', icon: 'truck' },
      { href: '/admin/couriers/scan', key: 'nav.scan', icon: 'box' },
      { href: '/admin/couriers/payouts', key: 'nav.payouts', icon: 'receipt' },
      { href: '/admin/couriers/report', key: 'nav.courierReport', icon: 'chart' },
      { href: '/admin/store#delivery-charge', key: 'nav.delivery', icon: 'store' },
    ],
  },
  {
    key: 'nav.group.leads',
    items: [
      { href: '/admin/orders/incomplete', key: 'nav.incomplete', icon: 'bag' },
      { href: '/admin/follow-ups', key: 'followUps.title', icon: 'phone' },
      { href: '/admin/customers', key: 'crm.title', icon: 'users' },
      { href: '/admin/landing', key: 'landing.title', icon: 'store' },
      { href: '/admin/newsletter', key: 'newsletter.admin', icon: 'chat' },
      { href: '/admin/reminders', key: 'nav.reminders', icon: 'alert' },
    ],
  },
  {
    key: 'nav.group.products',
    items: [
      { href: '/admin/products', key: 'nav.products', icon: 'box' },
      { href: '/admin/categories', key: 'nav.categories', icon: 'layers' },
      { href: '/admin/brands', key: 'nav.brands', icon: 'star' },
      { href: '/admin/size-charts', key: 'nav.sizeCharts', icon: 'grip' },
      { href: '/admin/reviews', key: 'nav.reviews', icon: 'star' },
    ],
  },
  {
    key: 'nav.group.inventory',
    items: [
      { href: '/admin/stock', key: 'nav.stock', icon: 'chart' },
      { href: '/admin/purchases', key: 'nav.purchases', icon: 'truck' },
    ],
  },
  {
    key: 'nav.group.design',
    items: [
      { href: '/admin/promotions', key: 'nav.promotions', icon: 'megaphone' },
      { href: '/admin/logo', key: 'nav.logo', icon: 'upload' },
      { href: '/admin/design', key: 'nav.design', icon: 'palette' },
      { href: '/admin/design#footerStyle', key: 'nav.footer', icon: 'layers' },
      { href: '/admin/layouts', key: 'nav.layouts', icon: 'home' },
      { href: '/admin/reels', key: 'reels.admin', icon: 'play' },
      { href: '/admin/popups', key: 'popups.title', icon: 'alert' },
      { href: '/admin/pages', key: 'nav.pages', icon: 'receipt' },
      { href: '/admin/blog', key: 'blog.title', icon: 'edit' },
      { href: '/admin/texts', key: 'nav.texts', icon: 'edit' },
      { href: '/admin/store#order-buttons', key: 'nav.checkout', icon: 'bag' },
    ],
  },
  {
    key: 'nav.group.marketing',
    items: [
      { href: '/admin/coupons', key: 'nav.coupons', icon: 'receipt' },
      { href: '/admin/flash-sale', key: 'flash.title', icon: 'trend' },
      { href: '/admin/combos', key: 'combos.title', icon: 'box' },
      { href: '/admin/gift-cards', key: 'nav.loyalty', icon: 'heart' },
      { href: '/admin/campaigns', key: 'nav.campaigns', icon: 'megaphone' },
      { href: '/admin/affiliates', key: 'aff.title', icon: 'users' },
      { href: '/admin/seo', key: 'nav.seo', icon: 'search' },
      { href: '/admin/tracking', key: 'tracking.title', icon: 'trend' },
      { href: '/admin/tracking/report', key: 'pixels.title', icon: 'chart' },
    ],
  },
  {
    key: 'nav.group.money',
    items: [
      { href: '/admin/reports', key: 'nav.reports', icon: 'chart' },
      { href: '/admin/expenses', key: 'nav.expenses', icon: 'receipt' },
      { href: '/admin/profit', key: 'nav.profit', icon: 'trend' },
    ],
  },
  {
    key: 'nav.group.ai',
    items: [
      { href: '/admin/ai/assistant', key: 'ai.assistant.title', icon: 'trend' },
      { href: '/admin/ai/knowledge', key: 'ai.knowledge.title', icon: 'chat' },
      { href: '/admin/ai/usage', key: 'ai.usage.title', icon: 'chart' },
    ],
  },
  {
    key: 'nav.group.team',
    items: [
      { href: '/admin/users', key: 'nav.users', icon: 'users' },
      { href: '/admin/staff', key: 'nav.staff', icon: 'users' },
      { href: '/admin/office', key: 'office.title', icon: 'store' },
      { href: '/admin/me', key: 'office.me', icon: 'user' },
      { href: '/admin/activity', key: 'activity.title', icon: 'trend' },
    ],
  },
  {
    key: 'nav.group.settings',
    items: [
      { href: '/admin/store', key: 'store.title', icon: 'store' },
      { href: '/admin/payments', key: 'nav.payments', icon: 'receipt' },
      { href: '/admin/messages', key: 'nav.messages', icon: 'chat' },
      { href: '/admin/notifications', key: 'notices.title', icon: 'alert' },
      { href: '/admin/app', key: 'nav.app', icon: 'phone' },
      { href: '/admin/features', key: 'nav.features', icon: 'layers' },
      { href: '/admin/backups', key: 'nav.backups', icon: 'download' },
      { href: '/admin/plan', key: 'nav.plan', icon: 'star' },
      { href: '/admin/help', key: 'nav.help', icon: 'help' },
    ],
  },
]

// Simple mode (spec §12.2): the everyday screens only — dashboard doubles as reports.
const SIMPLE = new Set([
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

export const adminMenu = (mode: AdminMode) =>
  menuGroups
    .map((g) => ({ ...g, items: g.items.filter((i) => mode === 'pro' || SIMPLE.has(i.href)) }))
    .filter((g) => g.items.length > 0)

export const isAdminMode = (v: unknown): v is AdminMode => v === 'simple' || v === 'pro'

/** The menu item for a path: the closest match, so a sub-page never lights up two items. */
export const activeHref = (path: string, hrefs: string[]) =>
  hrefs
    .filter((h) => path === h || (h !== '/admin' && path.startsWith(`${h}/`)))
    .sort((a, b) => b.length - a.length)[0]
