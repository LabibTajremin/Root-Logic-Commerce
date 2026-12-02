import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { breadcrumbLd, JsonLd } from '../../json-ld'
import { origin } from '../../origin'
import { ProductGrid } from '../../product-grid'
import { RichText } from '../../rich-text'
import { storefront } from '../../storefront'

type Props = { params: Promise<{ slug: string }> }

const post = async (slug: string) => {
  const { blog, store, on } = await storefront()
  return (on('blog') && (await blog.bySlug(store.id, slug))) || notFound()
}

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => {
  const p = await post((await params).slug)
  return {
    title: p.seoTitle || p.title,
    description: p.seoDescription || p.excerpt,
    openGraph: { type: 'article', title: p.seoTitle || p.title },
  }
}

/** B14: one post, its formatted body and the products it talks about. */
export default async function PostPage({ params }: Props) {
  const p = await post((await params).slug)
  const [{ t, catalog, store }, base] = await Promise.all([storefront(), origin()])
  const linked = (await catalog.listProducts(store.id, { status: 'active' })).filter((x) =>
    p.productIds.includes(x.id),
  )
  return (
    <article className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-10">
      <JsonLd
        data={breadcrumbLd(base, [
          { name: t('nav.home'), path: '/' },
          { name: t('blog.title'), path: '/blog' },
          { name: p.title, path: `/blog/${p.slug}` },
        ])}
      />
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: p.title,
          description: p.excerpt,
          datePublished: p.publishedAt!.toISOString(),
          dateModified: p.updatedAt.toISOString(),
          url: `${base}/blog/${p.slug}`,
        }}
      />
      <Link href="/blog" className="text-sm underline">
        {t('blog.title')}
      </Link>
      <h1 className="font-heading text-3xl md:text-4xl">{p.title}</h1>
      <p className="text-xs text-muted">
        {p.publishedAt!.toISOString().slice(0, 10)}
        {p.category && ` · ${p.category}`}
      </p>
      <RichText body={p.body} />
      {linked.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-heading text-2xl">{t('blog.products')}</h2>
          <ProductGrid products={linked} />
        </section>
      )}
    </article>
  )
}
