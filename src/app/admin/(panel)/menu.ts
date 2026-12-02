import type { IconName } from '@/ui/icon'

export type MenuItem = { href: string; key: string; icon: IconName }
export type MenuGroup = { key: string; items: MenuItem[] }
export const adminModes = ['simple', 'pro'] as const
export type AdminMode = (typeof adminModes)[number]

/** Every admin screen, grouped the way owners think about their shop. */
export const menuGroups: MenuGroup[] = [
  {
    key: 'nav.group.sell',
    items: [
      { href: '/admin', key: 'nav.dashboard', icon: 'chart' },
      { href: '/admin/orders', key: 'nav.orders', icon: 'receipt' },
      { href: '/admin/pos', key: 'nav.pos', icon: 'store' },
      { href: '/admin/products', key: 'nav.products', icon: 'box' },
      { href: '/admin/categories', key: 'nav.categories', icon: 'layers' },
      { href: '/admin/brands', key: 'nav.brands', icon: 'star' },
      { href: '/admin/size-charts', key: 'nav.sizeCharts', icon: 'grip' },
      { href: '/admin/reviews', key: 'nav.reviews', icon: 'star' },
      { href: '/admin/stock', key: 'nav.stock', icon: 'box' },
      { href: '/admin/purchases', key: 'nav.purchases', icon: 'truck' },
      { href: '/admin/promotions', key: 'nav.promotions', icon: 'megaphone' },
      { href: '/admin/landing', key: 'landing.title', icon: 'megaphone' },
      { href: '/admin/combos', key: 'combos.title', icon: 'box' },
      { href: '/admin/flash-sale', key: 'flash.title', icon: 'alert' },
      { href: '/admin/reels', key: 'reels.admin', icon: 'play' },
      { href: '/admin/popups', key: 'popups.title', icon: 'megaphone' },
      { href: '/admin/newsletter', key: 'newsletter.admin', icon: 'users' },
      { href: '/admin/affiliates', key: 'aff.title', icon: 'users' },
      { href: '/admin/campaigns', key: 'nav.campaigns', icon: 'megaphone' },
      { href: '/admin/reminders', key: 'nav.reminders', icon: 'alert' },
      { href: '/admin/customers', key: 'crm.title', icon: 'users' },
      { href: '/admin/follow-ups', key: 'followUps.title', icon: 'alert' },
      { href: '/admin/coupons', key: 'nav.coupons', icon: 'receipt' },
      { href: '/admin/gift-cards', key: 'nav.loyalty', icon: 'star' },
      { href: '/admin/fraud', key: 'nav.fraud', icon: 'alert' },
      { href: '/admin/couriers', key: 'nav.couriers', icon: 'truck' },
      { href: '/admin/payments', key: 'nav.payments', icon: 'receipt' },
    ],
  },
  {
    key: 'nav.group.design',
    items: [
      { href: '/admin/design', key: 'nav.design', icon: 'palette' },
      { href: '/admin/layouts', key: 'nav.layouts', icon: 'home' },
      { href: '/admin/pages', key: 'nav.pages', icon: 'store' },
      { href: '/admin/blog', key: 'blog.title', icon: 'edit' },
      { href: '/admin/texts', key: 'nav.texts', icon: 'edit' },
      { href: '/admin/seo', key: 'nav.seo', icon: 'trend' },
      { href: '/admin/app', key: 'nav.app', icon: 'home' },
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
    key: 'nav.group.settings',
    items: [
      { href: '/admin/store', key: 'store.title', icon: 'store' },
      { href: '/admin/notifications', key: 'notices.title', icon: 'alert' },
      { href: '/admin/expenses', key: 'nav.expenses', icon: 'receipt' },
      { href: '/admin/profit', key: 'nav.profit', icon: 'trend' },
      { href: '/admin/reports', key: 'nav.reports', icon: 'chart' },
      { href: '/admin/tracking', key: 'tracking.title', icon: 'trend' },
      { href: '/admin/tracking/report', key: 'pixels.title', icon: 'chart' },
      { href: '/admin/messages', key: 'nav.messages', icon: 'chat' },
      { href: '/admin/users', key: 'nav.users', icon: 'users' },
      { href: '/admin/staff', key: 'nav.staff', icon: 'users' },
      { href: '/admin/office', key: 'office.title', icon: 'users' },
      { href: '/admin/me', key: 'office.me', icon: 'home' },
      { href: '/admin/auto-call', key: 'call.title', icon: 'chat' },
      { href: '/admin/activity', key: 'activity.title', icon: 'trend' },
      { href: '/admin/backups', key: 'nav.backups', icon: 'box' },
      { href: '/admin/features', key: 'nav.features', icon: 'layers' },
      { href: '/admin/plan', key: 'nav.plan', icon: 'star' },
      { href: '/admin/help', key: 'nav.help', icon: 'help' },
    ],
  },
]

// Simple mode (spec §12.2): the everyday screens only — dashboard doubles as reports.
const SIMPLE = new Set([
  '/admin',
  '/admin/orders',
  '/admin/products',
  '/admin/stock',
  '/admin/messages',
  '/admin/design',
  '/admin/help',
])

export const adminMenu = (mode: AdminMode) =>
  menuGroups
    .map((g) => ({ ...g, items: g.items.filter((i) => mode === 'pro' || SIMPLE.has(i.href)) }))
    .filter((g) => g.items.length > 0)

export const isAdminMode = (v: unknown): v is AdminMode => v === 'simple' || v === 'pro'
