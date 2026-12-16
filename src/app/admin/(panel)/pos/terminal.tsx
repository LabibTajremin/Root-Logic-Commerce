'use client'

import { useState, type KeyboardEvent, type ReactNode } from 'react'
import { formatMoney, type MoneyFormat } from '@/modules/shared'
import { ActionForm } from '@/ui/action-form'
import { Labelled } from '@/ui/primitives'
import { sell } from './actions'

export type PosItem = {
  productId: string
  variantId: string | null
  name: string
  price: number
  sku: string | null
}
type Line = PosItem & { quantity: number }
const key = (i: PosItem) => `${i.productId}:${i.variantId}`
const field = 'min-h-11 rounded-control border border-line bg-surface px-3'

/** G5: tap or scan products in, take the money, print the receipt. */
export const Terminal = ({
  items,
  methods,
  labels: L,
  hints: H,
  moneyFormat,
}: {
  items: PosItem[]
  methods: { value: string; label: string }[]
  labels: Record<string, string>
  /** ⓘ help per field, rendered on the server. */
  hints: Record<string, ReactNode>
  moneyFormat: MoneyFormat
}) => {
  const money = (minor: number) => formatMoney(minor, moneyFormat)
  const [lines, setLines] = useState<Line[]>([])
  const [find, setFind] = useState('')
  const [missing, setMissing] = useState('')
  const [discount, setDiscount] = useState(0)
  const [method, setMethod] = useState(methods[0]!.value)
  const [received, setReceived] = useState(0)
  const add = (i: PosItem) =>
    setLines((ls) =>
      ls.some((l) => key(l) === key(i))
        ? ls.map((l) => (key(l) === key(i) ? { ...l, quantity: l.quantity + 1 } : l))
        : [...ls, { ...i, quantity: 1 }],
    )
  const step = (i: Line, by: number) =>
    setLines((ls) =>
      ls.flatMap((l) =>
        key(l) !== key(i) ? [l] : l.quantity + by > 0 ? [{ ...l, quantity: l.quantity + by }] : [],
      ),
    )
  // A barcode scanner types the code and presses Enter.
  const scan = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return
    e.preventDefault()
    const hit = items.find((i) => i.sku === find.trim())
    setMissing(hit ? '' : L.notFound!)
    if (!hit) return
    add(hit)
    setFind('')
  }
  const shown = items.filter((i) => i.name.toLowerCase().includes(find.trim().toLowerCase()))
  const subtotal = lines.reduce((n, l) => n + l.price * l.quantity, 0)
  const total = Math.max(0, subtotal - Math.round(discount * 100))
  const change = Math.round(received * 100) - total
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_380px]">
      <section className="flex flex-col gap-3">
        <Labelled
          id="pos-find"
          label={L.find}
          hint={H.find}
          className="flex flex-col gap-1 text-sm font-semibold"
        >
          <input
            id="pos-find"
            value={find}
            onChange={(e) => setFind(e.target.value)}
            onKeyDown={scan}
            autoFocus
            className={`${field} font-normal`}
          />
        </Labelled>
        <p role="status" className="rlc-note" data-tone="danger">
          {missing}
        </p>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3" data-testid="pos-items">
          {shown.map((i) => (
            <li key={key(i)}>
              <button
                type="button"
                onClick={() => add(i)}
                className="flex min-h-16 w-full flex-col items-start rounded-card border border-line bg-surface p-3 text-left text-sm"
              >
                <span className="font-semibold">{i.name}</span>
                <span>{money(i.price)}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <ActionForm
        action={sell}
        className="flex h-fit flex-col gap-3 rounded-card border border-line bg-surface p-4"
      >
        <h2 className="font-heading text-xl">{L.sale}</h2>
        <ul className="flex flex-col gap-2 text-sm" data-testid="pos-cart">
          {lines.map((l) => (
            <li key={key(l)} className="flex items-center gap-2">
              <span className="flex-1">{l.name}</span>
              <button
                type="button"
                onClick={() => step(l, -1)}
                aria-label={`${L.less}: ${l.name}`}
                className="size-11 rounded-control border border-line"
              >
                −
              </button>
              <span>{l.quantity}</span>
              <button
                type="button"
                onClick={() => step(l, 1)}
                aria-label={`${L.more}: ${l.name}`}
                className="size-11 rounded-control border border-line"
              >
                +
              </button>
              <span className="w-20 text-right">{money(l.price * l.quantity)}</span>
            </li>
          ))}
        </ul>
        <input
          type="hidden"
          name="lines"
          value={JSON.stringify(
            lines.map((l) => ({
              productId: l.productId,
              variantId: l.variantId,
              quantity: l.quantity,
            })),
          )}
        />
        <Labelled
          id="pos-discount"
          label={L.discount}
          hint={H.discount}
          className="flex flex-col gap-1 text-sm font-semibold"
        >
          <input
            id="pos-discount"
            type="number"
            name="discount"
            min={0}
            step="any"
            value={discount}
            onChange={(e) => setDiscount(Number(e.target.value))}
            className={`${field} font-normal`}
          />
        </Labelled>
        <p className="flex justify-between font-semibold" data-testid="pos-total">
          <span>{L.total}</span>
          <span>{money(total)}</span>
        </p>
        <Labelled
          id="pos-method"
          label={L.method}
          hint={H.method}
          className="flex flex-col gap-1 text-sm font-semibold"
        >
          <select
            id="pos-method"
            name="method"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
            className={`${field} font-normal`}
          >
            {methods.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </Labelled>
        <Labelled
          id="pos-received"
          label={L.received}
          hint={H.received}
          className="flex flex-col gap-1 text-sm font-semibold"
        >
          <input
            id="pos-received"
            type="number"
            min={0}
            step="any"
            value={received}
            onChange={(e) => setReceived(Number(e.target.value))}
            className={`${field} font-normal`}
          />
        </Labelled>
        <p className="flex justify-between text-sm" data-testid="pos-change">
          <span>{L.change}</span>
          <span>{change >= 0 ? money(change) : L.short}</span>
        </p>
        <Labelled
          id="pos-phone"
          label={L.phone}
          hint={H.phone}
          className="flex flex-col gap-1 text-sm font-semibold"
        >
          <input id="pos-phone" name="phone" type="tel" className={`${field} font-normal`} />
        </Labelled>
        <Labelled
          id="pos-name"
          label={L.name}
          hint={H.name}
          className="flex flex-col gap-1 text-sm font-semibold"
        >
          <input id="pos-name" name="name" maxLength={120} className={`${field} font-normal`} />
        </Labelled>
        <button className="min-h-12 rounded-control bg-button px-4 font-semibold text-button-text">
          {L.complete}
        </button>
      </ActionForm>
    </div>
  )
}
