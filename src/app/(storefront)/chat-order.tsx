'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import type { OrderDraft, OrderPreview } from '@/modules/ai'
import { cart, type CartLine } from './cart-store'
import { placeOrder } from './checkout/actions'

export type ChatOrderLabels = {
  summary: string
  zone: string
  delivery: string
  total: string
  confirm: string
  code: string
  codeSent: string
  placing: string
}

/**
 * I2: the order the assistant prepared, placed only when the shopper taps Confirm — through
 * the checkout action itself, so blocklists, limits and SMS codes apply as at checkout.
 */
export const ChatOrder = ({
  draft,
  preview,
  lines,
  labels,
}: {
  draft: OrderDraft
  preview: OrderPreview
  lines: CartLine[]
  labels: ChatOrderLabels
}) => {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [error, setError] = useState('')
  const [otpTo, setOtpTo] = useState('')
  const confirm = (code: string) =>
    start(async () => {
      const form = new FormData()
      for (const [k, v] of Object.entries(draft)) form.set(k, v)
      form.set('location', 'null')
      form.set('source', 'chat')
      form.set('code', code)
      form.set(
        'items',
        JSON.stringify(
          lines.map((l) => ({ productId: l.productId, variantId: l.variantId, quantity: l.qty })),
        ),
      )
      const r = await placeOrder(form)
      if ('error' in r) return setError(r.error)
      if ('otp' in r) return (setError(''), setOtpTo(r.otp))
      cart.clear()
      router.push(`/order/${r.orderNo}`)
    })
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        confirm(String(new FormData(e.currentTarget).get('code') ?? ''))
      }}
      aria-label={labels.summary}
      className="flex flex-col gap-2 rounded-card border border-line p-3 text-sm"
    >
      <p className="font-semibold">{labels.summary}</p>
      <ul>
        {preview.lines.map((l) => (
          <li key={l.name}>
            {l.qty} × {l.name}
          </li>
        ))}
      </ul>
      <p>
        {draft.name} · {draft.phone}
        <br />
        {draft.address}, {draft.area}, {draft.district}
      </p>
      <dl className="grid grid-cols-[1fr_auto] gap-x-3">
        <dt>{labels.zone}</dt>
        <dd>{preview.zone}</dd>
        <dt>{labels.delivery}</dt>
        <dd>{preview.delivery}</dd>
        <dt className="font-semibold">{labels.total}</dt>
        <dd className="font-semibold">{preview.total}</dd>
      </dl>
      {otpTo && (
        <label className="flex flex-col gap-1 font-semibold">
          {labels.codeSent.replace('{{to}}', otpTo)}
          <input
            name="code"
            required
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label={labels.code}
            className="min-h-11 rounded-control border border-line bg-surface px-3 font-normal"
          />
        </label>
      )}
      {error && (
        <p role="alert" className="rlc-note" data-tone="danger">
          {error}
        </p>
      )}
      <button
        disabled={pending}
        className="min-h-11 rounded-control bg-button px-4 font-semibold text-button-text disabled:opacity-60"
      >
        {pending ? labels.placing : labels.confirm}
      </button>
    </form>
  )
}
