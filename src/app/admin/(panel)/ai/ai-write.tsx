'use client'

import { useState, useTransition } from 'react'
import type { CopyTask } from '@/modules/ai'
import type { Written } from './write'

type Box = HTMLInputElement | HTMLTextAreaElement
const box = (id: string) => document.getElementById(id) as Box

export type AiWriteLabels = { working: string; undo: string }

/**
 * I6: "Write with AI" next to a field. It reads the fields it needs from the form, fills
 * in the answer (saving is still the owner's Save) and offers Undo.
 */
export const AiWrite = ({
  action,
  task,
  text,
  name = null,
  targets,
  to = 'en',
  label,
  labels,
}: {
  /** The editor's own server action (see ./write). */
  action: (input: Record<string, string>) => Promise<Written>
  task: CopyTask
  /** The field the AI works from. */
  text: string
  /** The product name field, when the task uses it. */
  name?: string | null
  /** Where the answer goes: one field, or title + description for SEO. */
  targets: string[]
  to?: 'en' | 'bn'
  label: string
  labels: AiWriteLabels
}) => {
  const [pending, start] = useTransition()
  const [error, setError] = useState('')
  const [before, setBefore] = useState<string[] | null>(null)
  const fill = (values: string[]) => targets.forEach((id, i) => (box(id).value = values[i]!))
  const run = () =>
    start(async () => {
      const r = await action({
        task,
        text: box(text).value,
        name: name ? box(name).value : '',
        to,
      })
      if (r.error) return setError(r.error)
      setError('')
      setBefore(targets.map((id) => box(id).value))
      fill(r.fields ? [r.fields.title, r.fields.description] : [r.text!])
    })
  return (
    <span className="flex flex-wrap items-center gap-2 text-sm">
      <button
        type="button"
        onClick={run}
        disabled={pending}
        className="min-h-11 rounded-control border border-line px-3 font-semibold disabled:opacity-60"
      >
        {pending ? labels.working : label}
      </button>
      {before && (
        <button
          type="button"
          onClick={() => (fill(before), setBefore(null))}
          className="min-h-11 px-2 underline"
        >
          {labels.undo}
        </button>
      )}
      {error && (
        <span role="alert" className="rlc-note" data-tone="danger">
          {error}
        </span>
      )}
    </span>
  )
}
