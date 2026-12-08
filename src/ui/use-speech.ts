'use client'

import { useRef, useState, useSyncExternalStore } from 'react'

type Recognition = {
  lang: string
  interimResults: boolean
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
  start(): void
  stop(): void
}
type SpeechWindow = {
  SpeechRecognition?: new () => Recognition
  webkitSpeechRecognition?: new () => Recognition
}

const engine = () => {
  const w = window as unknown as SpeechWindow
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}
const noop = () => () => {}

/**
 * F11/I4: the browser's own speech-to-text (Chrome understands Bangla). The shop never
 * records or uploads audio — only the words the browser hands back.
 */
export const useSpeech = (lang: string, onText: (text: string) => void) => {
  const supported = useSyncExternalStore(
    noop,
    () => !!engine(),
    () => false,
  )
  const [listening, setListening] = useState(false)
  // Why it stopped without words: 'not-allowed' (mic blocked), 'no-speech', 'network'…
  const [error, setError] = useState('')
  // Held so the browser can't drop the session mid-sentence, and so a second tap stops it.
  const live = useRef<Recognition>(null)
  const listen = () => {
    const r = new (engine()!)()
    live.current = r
    r.lang = lang
    r.interimResults = false
    r.onresult = (e) =>
      onText(
        Array.from(e.results)
          .map((x) => x[0]!.transcript)
          .join(' '),
      )
    r.onerror = (e) => setError(e.error)
    r.onend = () => setListening(false)
    setError('')
    setListening(true)
    r.start()
  }
  const stop = () => live.current!.stop()
  return { supported, listening, error, listen, stop }
}

/** Sets a form field the way typing would, so React's onChange/onInput handlers run. */
export const fillField = (id: string, value: string) => {
  if (!value) return
  const el = document.getElementById(id) as HTMLInputElement
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}
