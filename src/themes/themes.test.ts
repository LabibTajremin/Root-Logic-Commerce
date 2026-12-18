import { describe, expect, it } from 'vitest'
import { contrastRatio } from '@/modules/site-settings'
import { knownTheme, loadTheme, themeCss, themeIds } from '.'
import { theme as minimal } from './minimal'

describe('theme registry', () => {
  it('lists every theme folder and loads each with a complete slot set', async () => {
    expect([...themeIds]).toEqual(expect.arrayContaining(['minimal', 'organic', 'attar', 'ankito']))
    for (const id of themeIds) {
      const t = await loadTheme(id)
      expect(t.id).toBe(id)
      expect(Object.keys(t.slots).sort()).toEqual(Object.keys(minimal.slots).sort())
    }
    const ankito = await loadTheme('ankito')
    expect(ankito.slots.Header).not.toBe(minimal.slots.Header)
    expect(ankito.slots.Footer).toBe(minimal.slots.Footer)
  })

  it('ships the 12 industry themes, each with its own hero and card', async () => {
    const industry = ['thread', 'volt', 'pocket', 'stride', 'bloom', 'tiny'].concat([
      'hearth',
      'folio',
      'pulse',
      'lumen',
      'tanti',
      'care',
    ])
    for (const id of industry) {
      const t = await loadTheme(id)
      expect(t.slots.Hero).not.toBe(minimal.slots.Hero)
      expect(t.slots.ProductCard).not.toBe(minimal.slots.ProductCard)
    }
  })

  it('keeps muted text readable (AA) on every theme surface, light and dark', async () => {
    for (const id of themeIds) {
      const { palette } = await loadTheme(id)
      for (const p of [palette.light, palette.dark]) {
        expect(contrastRatio(p.muted, p.surface), id).toBeGreaterThanOrEqual(4.5)
        expect(contrastRatio(p.muted, p.soft), id).toBeGreaterThanOrEqual(4.5)
      }
    }
  })

  it('knows only registered theme ids', () => {
    expect(knownTheme('pulse')).toBe('pulse')
    expect(knownTheme('gone')).toBeNull()
    expect(knownTheme(null)).toBeNull()
  })

  it('falls back to minimal for an unknown (e.g. removed) theme', async () => {
    expect((await loadTheme('gone')).id).toBe('minimal')
  })

  it('renders theme tokens for light and dark', () => {
    expect(themeCss(minimal, 'light')).toContain('--color-surface:#FFFFFF')
    expect(themeCss(minimal, 'dark')).toContain('--radius-card:12px')
    expect(themeCss(minimal, 'dark')).toContain('--color-accent-ink:color-mix')
    expect(themeCss(minimal, 'light')).not.toContain('--color-accent-ink')
  })
})
