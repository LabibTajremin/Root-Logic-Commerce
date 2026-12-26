'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, useTransition } from 'react'
import { Icon } from '@/ui/icon'
import { SearchInput } from '@/ui/search-input'
import { adminSearch, type SearchHit } from './search-actions'

type Labels = Record<
  'open' | 'placeholder' | 'menus' | 'orders' | 'products' | 'none' | 'clear',
  string
>

/** ⌘K / Ctrl+K: jump to any screen, order or product. */
export const CommandPalette = ({ menu, labels }: { menu: SearchHit[]; labels: Labels }) => {
  const dialog = useRef<HTMLDialogElement>(null)
  const [q, setQ] = useState('')
  const [found, setFound] = useState<{ orders: SearchHit[]; products: SearchHit[] }>({
    orders: [],
    products: [],
  })
  const [, start] = useTransition()
  const open = () => dialog.current?.showModal()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        open()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const search = (v: string) => {
    setQ(v)
    // Two characters before asking the server: one letter matches half the shop.
    if (v.trim().length < 2) setFound({ orders: [], products: [] })
    else start(async () => setFound(await adminSearch(v.trim())))
  }
  const menus = q
    ? menu.filter((m) => `${m.label} ${m.detail}`.toLowerCase().includes(q.toLowerCase()))
    : menu
  const groups: [string, SearchHit[]][] = [
    [labels.menus, menus.slice(0, 6)],
    [labels.orders, found.orders],
    [labels.products, found.products],
  ]
  return (
    <>
      <button
        type="button"
        onClick={open}
        className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-control bg-soft py-1 pr-1 pl-3 text-sm text-muted md:max-w-sm"
      >
        <span className="min-w-0 flex-1 truncate text-left">{labels.open}</span>
        {/* Looks like the field's search button; the whole bar opens the palette. */}
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-control bg-button text-button-text"
        >
          <Icon name="search" size={16} />
        </span>
      </button>
      <dialog
        ref={dialog}
        aria-label={labels.open}
        className="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-card bg-surface p-0 text-text shadow-xl backdrop:bg-black/40"
      >
        <SearchInput
          autoFocus
          value={q}
          onValueChange={search}
          clearLabel={labels.clear}
          placeholder={labels.placeholder}
          aria-label={labels.placeholder}
          wrapperClassName="border-b border-line"
          className="min-h-12 bg-transparent text-base outline-none"
        />
        <div className="max-h-[60vh] overflow-y-auto p-2">
          {groups.every(([, hits]) => hits.length === 0) && (
            <p className="p-3 text-sm text-muted">{labels.none}</p>
          )}
          {groups
            .filter(([, hits]) => hits.length > 0)
            .map(([title, hits]) => (
              <section key={title} aria-label={title} className="flex flex-col">
                <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase text-muted">{title}</p>
                {hits.map((h) => (
                  <Link
                    key={h.href}
                    href={h.href}
                    onClick={() => dialog.current?.close()}
                    className="flex min-h-11 items-center gap-3 rounded-control px-3 text-sm hover:bg-soft"
                  >
                    <span className="flex-1 font-semibold">{h.label}</span>
                    <span className="text-xs text-muted">{h.detail}</span>
                  </Link>
                ))}
              </section>
            ))}
        </div>
      </dialog>
    </>
  )
}
