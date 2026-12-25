'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Icon, type IconName } from '@/ui/icon'
import { activeHref } from './menu'

export type NavItem = { href: string; label: string; icon: IconName }
export type NavGroup = { label: string; items: NavItem[] }

/** `folded` (Pro): groups open on tap, so 60 screens read as a dozen short headings. */
export const SideNav = ({ groups, folded }: { groups: NavGroup[]; folded: boolean }) => {
  const active = activeHref(
    usePathname(),
    groups.flatMap((g) => g.items.map((i) => i.href)),
  )
  return (
    <div className="flex flex-col gap-2">
      {groups.map((g) => {
        const here = g.items.some((i) => i.href === active)
        return (
          <details
            // A new key when the page moves into or out of a group reopens the right one.
            key={`${g.label}-${here}`}
            open={!folded || here}
            className="group"
          >
            <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 rounded-control px-3 text-sm font-semibold text-muted hover:bg-soft [&::-webkit-details-marker]:hidden">
              <span className="flex-1">{g.label}</span>
              <Icon
                name="chevronRight"
                size={14}
                className="transition-transform group-open:rotate-90"
              />
            </summary>
            <ul className="flex flex-col gap-0.5">
              {g.items.map((i) => (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    aria-current={i.href === active ? 'page' : undefined}
                    className="flex min-h-11 items-center gap-3 rounded-control px-3 text-sm aria-[current=page]:bg-accent-tint aria-[current=page]:font-semibold aria-[current=page]:text-accent-ink"
                  >
                    <Icon name={i.icon} />
                    {i.label}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        )
      })}
    </div>
  )
}

/**
 * Simple | Pro switch (Simple hides the advanced screens; they stay reachable from More),
 * and the F8 Light | Dark switch.
 */
export const ModeToggle = ({
  mode,
  labels,
  param = 'to',
  options = ['simple', 'pro'],
}: {
  mode: string
  labels: Record<string, string>
  param?: 'to' | 'theme'
  options?: readonly string[]
}) => {
  const back = usePathname()
  return (
    <nav
      aria-label={labels.label}
      className="grid grid-cols-2 rounded-control bg-soft p-0.5 text-sm font-semibold"
    >
      {options.map((m) => (
        <a
          key={m}
          href={`/admin/mode?${param}=${m}&back=${encodeURIComponent(back)}`}
          aria-current={m === mode ? 'true' : undefined}
          className="flex min-h-9 items-center justify-center rounded-control text-muted aria-[current]:bg-surface aria-[current]:text-text"
        >
          {labels[m]}
        </a>
      ))}
    </nav>
  )
}

// Mobile: one-thumb bottom nav (≥44px targets).
export const BottomNav = ({ items }: { items: NavItem[] }) => {
  const active = activeHref(
    usePathname(),
    items.map((i) => i.href),
  )
  return (
    <ul className="grid grid-cols-5">
      {items.map((i) => (
        <li key={i.href}>
          <Link
            href={i.href}
            aria-current={i.href === active ? 'page' : undefined}
            className="flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] text-muted aria-[current=page]:font-semibold aria-[current=page]:text-accent-ink"
          >
            <Icon name={i.icon} size={22} />
            {i.label}
          </Link>
        </li>
      ))}
    </ul>
  )
}
