const KEYS = ['blocked', 'noSpeech', 'failed', 'nameNumber', 'notPhone', 'checkPhone'] as const

export type VoiceNotes = Record<(typeof KEYS)[number], string>

/** What a mic button says when it couldn't hear, or heard something that doesn't fit. */
export const voiceNotes = (t: (k: string) => string) =>
  Object.fromEntries(KEYS.map((k) => [k, t(`voice.${k}`)])) as VoiceNotes
