'use client'

import { useState, useSyncExternalStore } from 'react'

type Recognition = {
  lang: string
  interimResults: boolean
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onend: (() => void) | null
  start(): void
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
  const listen = () => {
    const r = new (engine()!)()
    r.lang = lang
    r.interimResults = false
    r.onresult = (e) =>
      onText(
        Array.from(e.results)
          .map((x) => x[0]!.transcript)
          .join(' '),
      )
    r.onend = () => setListening(false)
    setListening(true)
    r.start()
  }
  return { supported, listening, listen }
}
