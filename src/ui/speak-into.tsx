'use client'

import { spokenName, spokenPhone } from '@/modules/orders/client'
import { Icon } from './icon'
import { fillField, useSpeech } from './use-speech'

const CLEAN = { text: (s: string) => s, name: spokenName, phone: spokenPhone }

/**
 * F11/I4: a mic button beside one field — tap, speak, and what was said is typed into the
 * field with this id (just the name, or just the digits for a phone). `onText` takes over
 * when the words need more work, e.g. an address read by the AI.
 */
export const SpeakInto = ({
  target,
  lang,
  labels,
  kind = 'text',
  onText,
}: {
  target: string
  lang: string
  labels: { speak: string; listening: string }
  kind?: keyof typeof CLEAN
  onText?: (said: string) => void
}) => {
  const { supported, listening, listen } = useSpeech(
    lang,
    onText ?? ((said) => fillField(target, CLEAN[kind](said))),
  )
  if (!supported) return null
  return (
    <button
      type="button"
      onClick={listen}
      disabled={listening}
      aria-label={listening ? labels.listening : labels.speak}
      aria-controls={target}
      data-listening={listening}
      className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-control border border-line text-muted hover:text-text disabled:opacity-60 data-[listening=true]:border-accent data-[listening=true]:text-accent"
    >
      <Icon name="mic" size={18} />
    </button>
  )
}
