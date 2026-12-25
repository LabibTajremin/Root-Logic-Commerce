'use client'

import { useState, type KeyboardEvent } from 'react'
import { searchDistricts, type District } from '@/modules/orders/client'
import { Icon } from '@/ui/icon'
import { fillField } from '@/ui/use-speech'

const intoView = (el: HTMLElement | null) => el?.scrollIntoView({ block: 'nearest' })

/** The 64 districts as a list that narrows while typing, in English or Bangla. */
export const DistrictPicker = ({
  label,
  listLabel,
  none,
}: {
  label: string
  listLabel: string
  none: string
}) => {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [at, setAt] = useState(0)
  const found = searchDistricts(query)
  const show = (q: string) => (setQuery(q), setAt(0), setOpen(true))
  const pick = (d: District) => {
    // Written like typing, so the form sees it; then the list goes.
    fillField('district', document.documentElement.lang === 'bn' ? d.bn : d.en)
    setOpen(false)
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') return setOpen(false)
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      if (!open) return show('')
      const step = e.key === 'ArrowDown' ? 1 : -1
      return setAt(Math.max(0, Math.min(found.length - 1, at + step)))
    }
    const d = found[at]
    if (e.key !== 'Enter' || !open || !d) return
    // Enter takes the marked district; it must not place the order.
    e.preventDefault()
    pick(d)
  }
  return (
    <div className="relative flex flex-col gap-1.5">
      <label htmlFor="district" className="text-sm font-semibold">
        {label}
      </label>
      <input
        id="district"
        name="district"
        data-kept
        required
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls="district-list"
        aria-activedescendant={open && found[at] ? `district-${found[at].en}` : undefined}
        autoComplete="off"
        className="min-h-11 rounded-control border border-line bg-surface ps-3 pe-10"
        onFocus={() => show('')}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onInput={(e) => {
          // Voice and location fill the box too; only the shopper's own typing opens the list.
          if (document.activeElement === e.currentTarget) show(e.currentTarget.value)
        }}
        onKeyDown={onKey}
      />
      <Icon
        name="chevronRight"
        size={16}
        className="pointer-events-none absolute end-3 top-10 rotate-90 text-muted"
      />
      {open && (
        // Phones: the whole list scrolls clear of the bottom menu when it opens.
        <div
          ref={intoView}
          className="absolute inset-x-0 top-full z-20 mt-1 scroll-mb-28 overflow-hidden rounded-control border border-line bg-surface shadow-lg"
        >
          {found.length === 0 ? (
            <p role="status" className="p-3 text-sm text-muted">
              {none}
            </p>
          ) : (
            <ul
              id="district-list"
              role="listbox"
              aria-label={listLabel}
              className="max-h-64 overflow-y-auto"
            >
              {found.map((d, i) => (
                <li
                  key={d.en}
                  id={`district-${d.en}`}
                  role="option"
                  aria-selected={i === at}
                  ref={i === at ? intoView : undefined}
                  // Keeps the focus (and so the list) until the tap lands.
                  onPointerDown={(e) => e.preventDefault()}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(d)}
                  className="flex min-h-11 cursor-pointer items-center px-3 text-sm hover:bg-soft aria-selected:bg-soft"
                >
                  {d.en} · {d.bn}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
