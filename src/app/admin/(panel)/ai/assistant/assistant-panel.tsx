'use client'

import { useState, useTransition, type FormEvent } from 'react'
import type { AssistantTable, Proposal } from '@/modules/ai'
import { ActionForm } from '@/ui/action-form'
import { SpeakInto } from '@/ui/speak-into'
import type { VoiceNotes } from '@/ui/voice-notes'
import { askAssistant, cancelAiAction, confirmAiAction } from './actions'

type Turn = {
  role: 'user' | 'assistant'
  text: string
  tables?: AssistantTable[]
  proposals?: Proposal[]
  error?: boolean
}

export type AssistantLabels = {
  placeholder: string
  /** F11: speech language and the mic button's names. */
  speechLang: string
  speak: string
  listening: string
  notes: VoiceNotes
  send: string
  working: string
  check: string
  confirm: string
  cancel: string
  done: string
  chips: string[]
}

/** I5: ask in plain words; answers come as tables, changes as cards to confirm. */
export const AssistantPanel = ({ labels }: { labels: AssistantLabels }) => {
  const [turns, setTurns] = useState<Turn[]>([])
  const [pending, start] = useTransition()
  const ask = (text: string) =>
    start(async () => {
      const mine: Turn = { role: 'user', text }
      const history = [...turns.filter((x) => !x.error), mine].map(({ role, text: t }) => ({
        role,
        text: t,
      }))
      const r = await askAssistant(history)
      const reply: Turn = r.error
        ? { role: 'assistant', text: r.error, error: true }
        : { role: 'assistant', text: r.text!, tables: r.tables, proposals: r.proposals }
      setTurns([...turns, mine, reply])
    })
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const input = e.currentTarget.elements.namedItem('q') as HTMLInputElement
    if (!input.value.trim()) return
    ask(input.value.trim())
    input.value = ''
  }
  return (
    <div className="flex flex-col gap-4">
      <div role="log" aria-live="polite" className="flex flex-col gap-4">
        {turns.map((m, i) => (
          <div
            key={i}
            data-role={m.role}
            className="flex flex-col gap-3 data-[role=user]:items-end"
          >
            <p
              role={m.error ? 'alert' : undefined}
              className={
                m.role === 'user'
                  ? 'max-w-[85%] rounded-card bg-button p-3 text-button-text'
                  : 'max-w-[85%] rounded-card bg-soft p-3'
              }
            >
              {m.text}
            </p>
            {m.tables?.map((tb) => (
              <table key={tb.title} className="w-full max-w-2xl text-sm">
                <caption className="text-left font-semibold">{tb.title}</caption>
                <tbody>
                  {tb.rows.map((row, r) => (
                    <tr key={r} className="border-b border-line">
                      {row.map((c, j) => (
                        <td key={j} className="py-1.5 pr-3">
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
            {m.proposals?.map((p) => (
              <section
                key={p.id}
                aria-label={labels.check}
                className="flex w-full max-w-2xl flex-col gap-3 rounded-card border border-line p-4"
              >
                <p className="font-semibold">{labels.check}</p>
                <p>{p.summary}</p>
                <div className="flex flex-wrap gap-2">
                  <ActionForm action={confirmAiAction} saved={labels.done}>
                    <input type="hidden" name="id" value={p.id} />
                    <button className="min-h-11 rounded-control bg-button px-4 font-semibold text-button-text">
                      {labels.confirm}
                    </button>
                  </ActionForm>
                  <ActionForm action={cancelAiAction}>
                    <input type="hidden" name="id" value={p.id} />
                    <button className="min-h-11 rounded-control border border-line px-4 font-semibold">
                      {labels.cancel}
                    </button>
                  </ActionForm>
                </div>
              </section>
            ))}
          </div>
        ))}
      </div>
      <ul className="flex flex-wrap gap-2">
        {labels.chips.map((c) => (
          <li key={c}>
            <button
              type="button"
              onClick={() => ask(c)}
              disabled={pending}
              className="min-h-11 rounded-full border border-line px-3 text-sm"
            >
              {c}
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={submit} className="flex flex-wrap gap-2">
        <label htmlFor="assistant-q" className="sr-only">
          {labels.placeholder}
        </label>
        <input
          id="assistant-q"
          name="q"
          maxLength={2000}
          autoComplete="off"
          placeholder={labels.placeholder}
          className="min-h-11 flex-1 rounded-control border border-line bg-surface px-3"
        />
        <SpeakInto
          target="assistant-q"
          lang={labels.speechLang}
          notes={labels.notes}
          labels={{ speak: labels.speak, listening: labels.listening }}
        />
        <button
          disabled={pending}
          className="min-h-11 rounded-control bg-button px-4 font-semibold text-button-text disabled:opacity-60"
        >
          {pending ? labels.working : labels.send}
        </button>
      </form>
    </div>
  )
}
