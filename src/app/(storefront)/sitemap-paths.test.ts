import { describe, expect, it } from 'vitest'
import { extraPaths } from './sitemap-paths'

describe('sitemap extras', () => {
  it('lists the switched-on sections, published pages and live brands', () => {
    expect(
      extraPaths({
        blog: true,
        combos: true,
        flashSale: true,
        pages: [{ slug: 'about' }],
        brands: [
          { slug: 'oud', archived: false },
          { slug: 'old', archived: true },
        ],
      }),
    ).toEqual(['/blog', '/combos', '/flash-sale', '/page/about', '/b/oud'])
    expect(
      extraPaths({ blog: false, combos: false, flashSale: false, pages: [], brands: [] }),
    ).toEqual([])
  })
})
