'use client'

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { stageUpload } from '@/app/admin/(panel)/upload-actions'
import { shrinkImages, stageVideos } from './fit-upload'

export type FormState = { error?: string; ok?: boolean }
type Action = (prev: FormState, form: FormData) => Promise<FormState>

/**
 * Form bound to a server action; shows the translated domain error or a saved note.
 * Submitted manually so a validation error never wipes what the owner typed
 * (React resets uncontrolled forms after `action=`); cleared only on success.
 */
export const ActionForm = ({
  action,
  children,
  className,
  saved,
  id,
}: {
  action: Action
  children: ReactNode
  className?: string
  saved?: string
  /** Lets controls elsewhere on the page join with `form={id}` (bulk selection). */
  id?: string
}) => {
  const [state, run, pending] = useActionState(action, {})
  const ref = useRef<HTMLFormElement>(null)
  // Photos are shrinking or a video is going up in parts before the action runs.
  const [preparing, setPreparing] = useState(false)
  useEffect(() => {
    if (state.ok) ref.current?.reset()
  }, [state])
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const raw = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter)
    setPreparing(true)
    const data = await stageVideos(await shrinkImages(raw), stageUpload)
    setPreparing(false)
    startTransition(() => run(data))
  }
  return (
    <form
      ref={ref}
      id={id}
      onSubmit={submit}
      className={className}
      aria-busy={pending || preparing}
    >
      {children}
      {state.error && (
        <p role="alert" className="rlc-note" data-tone="danger">
          {state.error}
        </p>
      )}
      {state.ok && saved && (
        <p role="status" className="rlc-note" data-tone="success">
          {saved}
        </p>
      )}
    </form>
  )
}
