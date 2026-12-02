'use client'

import { useState, useTransition } from 'react'
import { fillField } from '@/ui/fill-field'
import { useSpeech } from '@/ui/use-speech'
import { voiceFill } from './actions'

/**
 * I4: "Just talk, we order" — the shopper says their details, the AI fills the form,
 * and they check it before placing the order. No audio leaves the browser.
 */
export const VoiceCheckout = ({
  lang,
  labels,
}: {
  lang: string
  labels: Record<'speak' | 'listening' | 'working' | 'filled', string>
}) => {
  const [note, setNote] = useState('')
  const [pending, start] = useTransition()
  const { supported, listening, listen } = useSpeech(lang, (said) =>
    start(async () => {
      const r = await voiceFill(said)
      if ('error' in r) return setNote(r.error)
      for (const [id, v] of Object.entries(r)) fillField(id, v)
      setNote(labels.filled)
    }),
  )
  if (!supported) return null
  return (
    <div className="flex flex-col gap-2 rounded-card border border-dashed border-line p-3">
      <button
        type="button"
        onClick={listen}
        disabled={listening || pending}
        className="min-h-11 w-fit rounded-control border border-line px-4 text-sm font-semibold disabled:opacity-60"
      >
        {listening ? labels.listening : pending ? labels.working : labels.speak}
      </button>
      <p role="status" className="text-sm" data-testid="voice-note">
        {note}
      </p>
    </div>
  )
}
