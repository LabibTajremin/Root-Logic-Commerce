import Link from 'next/link'
import { Icon } from '@/ui/icon'

type Props = {
  categories: { name: string; slug: string }[]
  pages: { slug: string; title: string }[]
  labels: { menu: string; search: string; all: string; track: string }
}

/**
 * BUG-11: phones get a search icon and a menu of categories, tracking and shop pages in the
 * header. A plain <details>, so it opens without JavaScript; wide screens keep the nav bar.
 */
export const MobileMenu = ({ categories, pages, labels }: Props) => (
  <>
    <Link
      href="/search"
      aria-label={labels.search}
      className="inline-flex size-11 shrink-0 items-center justify-center rounded-control lg:hidden"
    >
      <Icon name="search" size={20} />
    </Link>
    <details className="relative lg:hidden">
      <summary
        aria-label={labels.menu}
        className="flex size-11 cursor-pointer list-none items-center justify-center rounded-control [&::-webkit-details-marker]:hidden"
      >
        <Icon name="menu" size={22} />
      </summary>
      <nav
        aria-label={labels.menu}
        className="absolute right-0 top-12 z-40 flex max-h-[70dvh] w-64 flex-col gap-1 overflow-y-auto rounded-card border border-line bg-surface p-2 shadow-xl"
      >
        <Link
          href="/search"
          className="flex min-h-11 items-center rounded-control px-3 hover:bg-soft"
        >
          {labels.all}
        </Link>
        {categories.map((c) => (
          <Link
            key={c.slug}
            href={`/c/${c.slug}`}
            className="flex min-h-11 items-center rounded-control px-3 hover:bg-soft"
          >
            {c.name}
          </Link>
        ))}
        <hr className="my-1 border-line" />
        <Link
          href="/track"
          className="flex min-h-11 items-center rounded-control px-3 hover:bg-soft"
        >
          {labels.track}
        </Link>
        {pages.map((p) => (
          <Link
            key={p.slug}
            href={`/page/${p.slug}`}
            className="flex min-h-11 items-center rounded-control px-3 text-sm text-muted hover:bg-soft"
          >
            {p.title}
          </Link>
        ))}
      </nav>
    </details>
  </>
)
