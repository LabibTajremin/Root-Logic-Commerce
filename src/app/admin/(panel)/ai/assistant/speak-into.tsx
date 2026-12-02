'use client'

import { Icon } from '@/ui/icon'
import { fillField } from '@/ui/fill-field'
import { useSpeech } from '@/ui/use-speech'

/** F11: a mic button that types what was said into the field with this id. */
export const SpeakInto = ({
  target,
  lang,
  labels,
}: {
  target: string
  lang: string
  labels: { speak: string; listening: string }
}) => {
  const { supported, listening, listen } = useSpeech(lang, (text) => fillField(target, text))
  if (!supported) return null
  return (
    <button
      type="button"
      onClick={listen}
      disabled={listening}
      aria-label={listening ? labels.listening : labels.speak}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-control border border-line disabled:opacity-60"
    >
      <Icon name="chat" size={18} />
    </button>
  )
}
