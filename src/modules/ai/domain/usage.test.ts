import { describe, expect, it } from 'vitest'
import { capFor, periodOf, tokenCost, usedPercent } from './usage'

describe('AI usage rules (I7)', () => {
  it('takes a SUPER_ADMIN cap first, then the plan default; aiImagePro raises try-on', () => {
    expect(capFor('chat', undefined, false)).toBe(1000)
    expect(capFor('chat', 5, true)).toBe(5)
    expect(capFor('image', undefined, false)).toBe(20)
    expect(capFor('image', undefined, true)).toBe(100)
    expect(capFor('image', 0, true)).toBe(0)
  })

  it('prices tokens per model (unknown models at the default rate)', () => {
    const u = { input: 1000, output: 500, cacheRead: 2000, cacheWrite: 400 }
    // 1000×4 + 400×5 + 2000×0.2 + 500×20 micro-dollars
    expect(tokenCost('claude-opus-5-5', u)).toBe(16_400)
    expect(tokenCost('someday-model', u)).toBe(16_400)
    expect(tokenCost('claude-haiku-5-5', u)).toBe(420)
  })

  it('counts months in Bangladesh time and fills the bar up to 100', () => {
    expect(periodOf(new Date('2026-11-30T17:59:00Z'))).toBe('2026-11')
    expect(periodOf(new Date('2026-11-30T18:00:00Z'))).toBe('2026-12')
    expect(usedPercent(5, 20)).toBe(25)
    expect(usedPercent(30, 20)).toBe(100)
    expect(usedPercent(0, 0)).toBe(100)
  })
})
