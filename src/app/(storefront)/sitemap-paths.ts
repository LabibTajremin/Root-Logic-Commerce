type Extras = {
  blog: boolean
  combos: boolean
  flashSale: boolean
  pages: { slug: string }[]
  brands: { slug: string; archived: boolean }[]
}

/** Shop pages beyond products and categories that search engines should find (BUG-12). */
export const extraPaths = (x: Extras) => [
  ...(x.blog ? ['/blog'] : []),
  ...(x.combos ? ['/combos'] : []),
  ...(x.flashSale ? ['/flash-sale'] : []),
  ...x.pages.map((p) => `/page/${p.slug}`),
  ...x.brands.filter((b) => !b.archived).map((b) => `/b/${b.slug}`),
]
