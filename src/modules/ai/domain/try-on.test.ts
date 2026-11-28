import { describe, expect, it } from 'vitest'
import { dayOf, tryOnPrompt } from './try-on'

describe('try-on rules (I3)', () => {
  it('counts days in Bangladesh time and keeps the product true to its photo', () => {
    expect(dayOf(new Date('2026-11-28T17:59:00Z'))).toBe('2026-11-28')
    expect(dayOf(new Date('2026-11-28T18:00:00Z'))).toBe('2026-11-29')
    expect(tryOnPrompt('Kurta')).toContain('"Kurta"')
    expect(tryOnPrompt('Kurta')).toContain('no watermark')
  })
})
