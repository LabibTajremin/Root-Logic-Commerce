import { existsSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { ProductView, StoreView } from './_contract'
import { loadTheme, themeDemo } from '.'
import { theme as minimal } from './minimal'

const industry = ['thread', 'volt', 'pocket', 'stride', 'bloom', 'tiny'].concat([
  'hearth',
  'folio',
  'pulse',
  'lumen',
  'tanti',
  'care',
])

const store: StoreView = {
  name: 'Nodi',
  slug: 'nodi',
  showName: true,
  logo: null,
  footerLogo: null,
}
const categories = [
  { name: 'Shirts', slug: 'shirts' },
  { name: 'Shoes', slug: 'shoes' },
]
const product: ProductView = {
  id: 'p1',
  name: 'Linen Shirt',
  slug: 'linen-shirt',
  price: '৳ 2,290',
  compareAt: '৳ 2,990',
  inStock: true,
  badges: [{ text: 'Save 23%', tone: 'danger' }],
  left: 3,
  image: { src: '/api/media/x', color: '#eee' },
  rating: { average: 4.6, count: 12, label: '4.6 (12 reviews)' },
}
const footerLabels = {
  shop: 'Shop',
  help: 'Help',
  track: 'Track order',
  search: 'Search',
  payWith: 'We accept',
  codShort: 'Cash on delivery',
}
const all = { categories: true, help: true, payments: true }
const none = { categories: false, help: false, payments: false }
const html = renderToStaticMarkup

describe('industry themes (Figma pages 01–12)', () => {
  it('each overrides header, footer, hero, card and category chips', async () => {
    for (const id of industry) {
      const { slots } = await loadTheme(id)
      for (const slot of ['Header', 'Footer', 'Hero', 'ProductCard', 'CategoryNav'] as const)
        expect(slots[slot], `${id}.${slot}`).not.toBe(minimal.slots[slot])
    }
  })

  it('renders every slot with its content, links and the Figma hero photo', async () => {
    for (const id of industry) {
      const { slots: S } = await loadTheme(id)
      const header = html(
        <S.Header store={store} categories={categories} actions={<button>Cart</button>} />,
      )
      expect(header, id).toContain('href="/c/shoes"')
      expect(header).toContain('<button>Cart</button>')
      expect(header).toContain('>Nodi</span>')

      const hero = html(<S.Hero store={store} title="Nodi" sub="Fast delivery" cta={<a>Shop</a>} />)
      expect(hero.match(/<h1/g), id).toHaveLength(1)
      expect(hero).toContain('Fast delivery')
      expect(hero).toMatch(/<img[^>]+hero[^>]*\.webp/)

      const card = html(
        <S.ProductCard
          product={product}
          action={<button>Add</button>}
          labels={{ soldOut: 'Sold out', left: 'Only {{n}} left' }}
        />,
      )
      expect(card, id).toContain('href="/p/linen-shirt"')
      expect(card).toContain('৳ 2,990')
      expect(card).toContain('<button>Add</button>')
      const out = html(
        <S.ProductCard
          product={{ ...product, inStock: false, image: null, compareAt: null, rating: null }}
          action={<button>Add</button>}
          labels={{ soldOut: 'Sold out', left: 'Only {{n}} left' }}
        />,
      )
      expect(out).toContain('Sold out')
      expect(out).not.toContain('<button>')

      const chips = html(<S.CategoryNav categories={categories} active="shoes" allLabel="All" />)
      expect(chips, id).toContain('aria-current="page"')
      expect(chips).toContain('href="/search"')
      // With no category picked, "All" is the current chip.
      const all = html(<S.CategoryNav categories={categories} allLabel="All" />)
      expect(all).toMatch(
        /aria-current="page"[^>]*href="\/search"|href="\/search"[^>]*aria-current="page"/,
      )
    }
  })

  it('footer follows the owner’s footer switches', async () => {
    for (const id of industry) {
      const { Footer } = (await loadTheme(id)).slots
      const full = html(
        <Footer
          store={store}
          categories={categories}
          text="Clothes for brighter days"
          credit
          labels={footerLabels}
          look={{ style: 'classic', show: all }}
          pages={[{ slug: 'about', title: 'About us' }]}
        />,
      )
      expect(full, id).toContain('Clothes for brighter days')
      expect(full).toContain('href="/page/about"')
      expect(full).toContain('bKash')
      expect(full).toContain('Cash on delivery')
      expect(full).toContain('Root Logic Lab')
      const bare = html(
        <Footer
          store={store}
          categories={categories}
          credit={false}
          labels={footerLabels}
          look={{ style: 'minimal', show: none }}
          pages={[]}
        />,
      )
      expect(bare).not.toContain('href="/track"')
      expect(bare).not.toContain('bKash')
      expect(bare).not.toContain('Root Logic Lab')
    }
  })

  it('shows the owner’s logo, or a monogram when the name is hidden', async () => {
    for (const id of industry) {
      const { Header } = (await loadTheme(id)).slots
      const logo = html(
        <Header store={{ ...store, logo: '/api/media/logo' }} categories={[]} actions={null} />,
      )
      expect(logo, id).toContain('<img')
      const hidden = html(
        <Header store={{ ...store, showName: false }} categories={[]} actions={null} />,
      )
      expect(hidden).toContain('data-show-name="false"')
      expect(hidden).toMatch(/aria-hidden="true"[^>]*>N<\/span>/)
    }
  })

  it('each ships four sample products with their photos; other themes ship none', async () => {
    for (const id of industry) {
      const items = await themeDemo(id)
      expect(items, id).toHaveLength(4)
      for (const d of items) {
        expect(d.file).toBe(`src/themes/${id}/demo/${d.image}`)
        expect(existsSync(d.file), d.file).toBe(true)
        expect(d.compareAtPrice ?? Infinity).toBeGreaterThan(d.price)
      }
      expect(new Set(items.map((d) => d.name)).size).toBe(4)
    }
    expect(await themeDemo('minimal')).toEqual([])
  })
})
