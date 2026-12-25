import { cookies } from 'next/headers'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { translate } from '@/i18n'
import { isAllowed } from '@/modules/access'
import { toCssVars } from '@/modules/site-settings'
import { currentActor, currentLocale, currentSettings, currentStore } from '@/server/request'
import { runtime } from '@/server/runtime'
import { Icon } from '@/ui/icon'
import { LangToggle } from '@/ui/lang-toggle'
import { CommandPalette } from './command-palette'
import { Bell } from './notifications/bell'
import { adminMenu, isAdminMode, menuGroups } from './menu'
import { BottomNav, ModeToggle, SideNav, type NavGroup, type NavItem } from './nav'
import { SignOut } from './sign-out'

export default async function PanelLayout({ children }: { children: ReactNode }) {
  const [actor, store, locale] = await Promise.all([
    currentActor(),
    currentStore(),
    currentLocale(),
  ])
  // Role AND tenant: a user of another store is treated as signed out here.
  if (!actor || !isAllowed(actor, 'orders.manage', store.id)) redirect('/admin/login')
  const [{ design }, { container }] = await Promise.all([currentSettings(), runtime()])
  const [notices, due] = await Promise.all([
    container.notifications.poll(store.id),
    container.crm.due(store.id),
  ])
  const t = (k: string) => translate(locale, k)
  const jar = await cookies()
  const saved = jar.get('admin-mode')?.value
  const theme = jar.get('admin-theme')?.value === 'dark' ? 'dark' : 'light'
  const mode = isAdminMode(saved) ? saved : 'simple'
  const groups: NavGroup[] = adminMenu(mode).map((g) => ({
    label: t(g.key),
    items: g.items.map((i) => ({
      href: i.href,
      // F5: open follow-ups due today or earlier, as a count on the menu item.
      label: i.href === '/admin/follow-ups' && due > 0 ? `${t(i.key)} (${due})` : t(i.key),
      icon: i.icon,
    })),
  }))
  const item = (href: string) => groups.flatMap((g) => g.items).find((i) => i.href === href)!
  const bottom: NavItem[] = [
    { href: '/admin', label: t('nav.home'), icon: 'home' },
    item('/admin/orders'),
    item('/admin/products'),
    item('/admin/stock'),
    { href: '/admin/more', label: t('nav.more'), icon: 'menu' },
  ]
  return (
    <div className="flex min-h-dvh bg-bg text-text" data-admin-theme={theme}>
      {/* Admin wears the owner's brand: accent + fonts from the store design. */}
      <style>{toCssVars(design)}</style>
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-4 overflow-y-auto border-r border-line bg-surface p-4 lg:flex">
        <Link href="/admin" className="flex items-center gap-2 px-2 py-1 font-heading text-lg">
          <span className="inline-flex size-8 items-center justify-center rounded-control bg-button text-button-text">
            <Icon name="store" size={18} />
          </span>
          {design.brand.name}
        </Link>
        <ModeToggle
          mode={mode}
          labels={{ label: t('nav.mode'), simple: t('nav.simple'), pro: t('nav.pro') }}
        />
        <ModeToggle
          mode={theme}
          param="theme"
          options={['light', 'dark']}
          labels={{ label: t('nav.theme'), light: t('nav.light'), dark: t('nav.dark') }}
        />
        <nav aria-label="Admin">
          <SideNav groups={groups} folded={mode === 'pro'} />
          {mode === 'simple' && (
            <Link
              href="/admin/more"
              className="mt-2 flex min-h-11 items-center gap-3 rounded-control border border-line px-3 text-sm font-semibold"
            >
              <Icon name="menu" />
              {t('nav.all')}
            </Link>
          )}
        </nav>
        <p className="mt-auto px-2 text-xs text-muted">{t('common.poweredBy')}</p>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
        <header className="flex items-center justify-end gap-2 border-b border-line px-4 py-2 lg:px-8">
          <CommandPalette
            menu={menuGroups.flatMap((g) =>
              g.items.map((i) => ({ href: i.href, label: t(i.key), detail: t(g.key) })),
            )}
            labels={{
              open: t('search.open'),
              placeholder: t('search.placeholder'),
              menus: t('search.menus'),
              orders: t('nav.orders'),
              products: t('nav.products'),
              none: t('search.none'),
              clear: t('common.clearSearch'),
            }}
          />
          <Bell
            unread={notices.unread}
            latestId={notices.latest?.id ?? null}
            labels={{
              bell: t('notices.title'),
              newOrder: t('notices.newOrder'),
              open: t('notices.open'),
            }}
          />
          <LangToggle locale={locale} />
          <SignOut label={t('admin.signOut')} />
        </header>
        {/* BUG-09: long names, links and slugs wrap instead of pushing the page sideways on phones. */}
        <main className="rlc-admin-main flex min-w-0 flex-col gap-6 p-4 lg:p-8">{children}</main>
      </div>
      <nav
        aria-label="Admin mobile"
        className="fixed inset-x-0 bottom-0 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <BottomNav items={bottom} />
      </nav>
    </div>
  )
}
