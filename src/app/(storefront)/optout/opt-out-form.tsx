'use client'

import { useActionState } from 'react'
import { optOut, type OptOutState } from './actions'

export const OptOutForm = ({
  token,
  labels,
}: {
  token: string
  labels: Record<'confirm' | 'done' | 'bad', string>
}) => {
  const [state, run, pending] = useActionState<OptOutState, FormData>(optOut, {})
  if (state.done) return <p role="status">{labels.done}</p>
  return (
    <form action={run} className="flex flex-col gap-3">
      <input type="hidden" name="t" value={token} />
      {state.bad && (
        <p role="alert" className="rlc-note" data-tone="danger">
          {labels.bad}
        </p>
      )}
      <button
        disabled={pending}
        className="min-h-11 w-fit rounded-control bg-button px-4 font-semibold text-button-text"
      >
        {labels.confirm}
      </button>
    </form>
  )
}
