'use client'

import { useActionState } from 'react'
import { notifyMe, type NotifyState } from './notify-actions'

/** A14: a phone box under "Sold out"; one SMS when the product is back. */
export const NotifyMe = ({
  productId,
  labels,
}: {
  productId: string
  labels: Record<'title' | 'phone' | 'send' | 'done', string>
}) => {
  const [state, run, pending] = useActionState<NotifyState, FormData>(notifyMe, {})
  if (state.done) return <p role="status">{labels.done}</p>
  return (
    <form action={run} className="flex flex-col gap-2 rounded-card border border-line p-4">
      <p className="text-sm font-semibold">{labels.title}</p>
      <input type="hidden" name="productId" value={productId} />
      <label className="flex flex-col gap-1 text-sm">
        {labels.phone}
        <input
          name="phone"
          type="tel"
          inputMode="tel"
          required
          className="min-h-11 rounded-control border border-line bg-surface px-3"
        />
      </label>
      {state.error && (
        <p role="alert" className="rlc-note" data-tone="danger">
          {state.error}
        </p>
      )}
      <button
        disabled={pending}
        className="min-h-11 w-fit rounded-control bg-button px-4 font-semibold text-button-text"
      >
        {labels.send}
      </button>
    </form>
  )
}
