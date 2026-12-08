import { describe, expect, it } from 'vitest'
import { baseDesign, toCssVars } from './design'
import { patternIds, patternUrl } from './patterns'

describe('background patterns', () => {
  it('has 24 tiles, each an encoded SVG url safe for a <style> tag', () => {
    expect(patternIds).toHaveLength(24)
    for (const id of patternIds) {
      const url = patternUrl(id)
      expect(url).toMatch(/^url\("data:image\/svg\+xml,%3Csvg/)
      expect(url.slice(5, -2)).not.toMatch(/[<>"{};]/)
    }
    expect(patternUrl('none')).toBe('none')
  })

  it('shows the layer only when a pattern is picked', () => {
    const off = toCssVars(baseDesign)
    expect(off).toContain('--pattern:none')
    expect(off).toContain('--pattern-opacity:0;')
    const on = toCssVars({ ...baseDesign, background: { pattern: 'p07', patternOpacity: 30 } })
    expect(on).toContain('--pattern-opacity:0.3;')
    expect(on).toContain('--pattern:url("data:image/svg+xml,')
  })
})
