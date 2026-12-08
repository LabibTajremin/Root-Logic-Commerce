'use client'

import { useState } from 'react'
import { spokenName, spokenPhone } from '@/modules/orders/client'
import { Icon } from './icon'
import { fillField, useSpeech } from './use-speech'
import type { VoiceNotes } from './voice-notes'

type Note = keyof VoiceNotes | ''

// Each kind cleans what was said and names the note to show when it doesn't fit the field.
const CLEAN: Record<'text' | 'name' | 'phone', (said: string) => { value: string; note: Note }> = {
  text: (said) => ({ value: said, note: '' }),
  name: (said) => {
    const value = spokenName(said)
    return { value, note: /[\d০-৯]/.test(value) ? 'nameNumber' : '' }
  },
  phone: (said) => {
    const value = spokenPhone(said)
    return { value, note: !value ? 'notPhone' : /^01\d{9}$/.test(value) ? '' : 'checkPhone' }
  },
}

// The browser's reasons for stopping without words, as the note to show.
const ERRORS: Record<string, keyof VoiceNotes> = {
  'not-allowed': 'blocked',
  'service-not-allowed': 'blocked',
  'no-speech': 'noSpeech',
}

/**
 * F11/I4: a mic button beside one field — tap, speak, and what was said is typed into the
 * field with this id (just the name, or just the digits for a phone). It turns blue while
 * it listens; a second tap stops it. `onText` takes over when the words need more work,
 * e.g. an address read by the AI.
 */
export const SpeakInto = ({
  target,
  lang,
  labels,
  notes,
  kind = 'text',
  onText,
}: {
  target: string
  lang: string
  labels: { speak: string; listening: string }
  notes: VoiceNotes
  kind?: keyof typeof CLEAN
  onText?: (said: string) => void
}) => {
  const [note, setNote] = useState<Note>('')
  const fill = (said: string) => {
    const heard = CLEAN[kind](said)
    fillField(target, heard.value)
    setNote(heard.note)
  }
  const { supported, listening, error, listen, stop } = useSpeech(lang, onText ?? fill)
  if (!supported) return null
  const shown: Note = error ? (ERRORS[error] ?? 'failed') : note
  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (listening) return stop()
          setNote('')
          // The caret goes to the field too, so the device's own dictation also lands there.
          document.getElementById(target)!.focus()
          listen()
        }}
        aria-pressed={listening}
        aria-label={listening ? labels.listening : labels.speak}
        aria-controls={target}
        className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-control border border-line text-muted transition-colors hover:text-text aria-pressed:border-blue-600 aria-pressed:bg-blue-600 aria-pressed:text-white aria-pressed:ring-4 aria-pressed:ring-blue-500/30"
      >
        <Icon name="mic" size={18} />
      </button>
      <p role="status" className="basis-full empty:hidden">
        {shown && (
          <span className="rlc-note" data-tone={error ? 'danger' : 'warning'}>
            {notes[shown]}
          </span>
        )}
      </p>
    </>
  )
}
