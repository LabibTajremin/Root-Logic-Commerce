import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import Link from 'next/link'
import { Icon } from '@/ui/icon'
import { adminContext } from '../context'
import { menuGroups } from '../menu'
import { ModeToggle } from '../nav'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'More' }

// Every screen, whatever the Simple/Pro choice — nothing is ever out of reach on a phone.
export default async function MorePage() {
  const { t, crm, store } = await adminContext('orders.manage')
  const due = await crm.due(store.id)
  const theme = (await cookies()).get('admin-theme')?.value === 'dark' ? 'dark' : 'light'
  return (
    <>
      <PageTitle id="more" />
      {/* Phones have no side menu, so light/dark lives here. */}
      <div className="lg:hidden">
        <ModeToggle
          mode={theme}
          param="theme"
          options={['light', 'dark']}
          labels={{ label: t('nav.theme'), light: t('nav.light'), dark: t('nav.dark') }}
        />
      </div>
      {menuGroups.map((g) => (
        <section key={g.key} className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{t(g.key)}</h2>
          <ul className="divide-y divide-line rounded-card border border-line bg-surface">
            {g.items.map((i) => (
              <li key={i.href}>
                <Link href={i.href} className="flex min-h-14 items-center gap-3 px-4">
                  <Icon name={i.icon} className="text-accent-ink" />
                  <span className="flex-1">
                    {/* F5: same due count as the side menu, which phones don't show. */}
                    {i.href === '/admin/follow-ups' && due > 0 ? `${t(i.key)} (${due})` : t(i.key)}
                  </span>
                  <Icon name="chevronRight" size={16} className="text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
