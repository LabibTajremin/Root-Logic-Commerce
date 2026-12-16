import type { MetadataRoute } from 'next'
import { origin } from './origin'
import { extraPaths } from './sitemap-paths'
import { storefront } from './storefront'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [{ store, catalog, allCategories, blog, pages, sale, on }, base] = await Promise.all([
    storefront(),
    origin(),
  ])
  const [products, posts, published, brands] = await Promise.all([
    catalog.listProducts(store.id, { status: 'active' }),
    // B14: published posts, with the blog module on.
    on('blog') ? blog.published(store.id) : [],
    pages.published(store.id),
    catalog.listBrands(store.id),
  ])
  const extras = extraPaths({
    blog: on('blog'),
    combos: on('combos'),
    flashSale: sale !== null,
    pages: published,
    brands,
  })
  return [
    { url: `${base}/`, changeFrequency: 'daily', priority: 1 },
    ...allCategories.map((c) => ({
      url: `${base}/c/${c.slug}`,
      changeFrequency: 'weekly' as const,
    })),
    ...products.map((p) => ({ url: `${base}/p/${p.slug}`, changeFrequency: 'weekly' as const })),
    ...posts.map((p) => ({ url: `${base}/blog/${p.slug}`, lastModified: p.updatedAt })),
    ...extras.map((path) => ({ url: `${base}${path}` })),
  ]
}
