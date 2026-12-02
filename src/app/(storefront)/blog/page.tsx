import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { storefront } from '../storefront'

export const metadata: Metadata = { title: 'Blog' }

/** B14: published posts, newest first, filtered by category. */
export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>
}) {
  const [{ blog, store, on, t }, { category = '' }] = await Promise.all([
    storefront(),
    searchParams,
  ])
  if (!on('blog')) notFound()
  const [posts, categories] = await Promise.all([
    blog.published(store.id, category),
    blog.categories(store.id),
  ])
  return (
    <section className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-10">
      <h1 className="font-heading text-3xl">{t('blog.title')}</h1>
      <nav aria-label={t('blog.categories')} className="flex flex-wrap gap-2 empty:hidden">
        {categories.map((c) => (
          <Link
            key={c}
            href={c === category ? '/blog' : `/blog?category=${encodeURIComponent(c)}`}
            aria-current={c === category ? 'page' : undefined}
            className="min-h-11 content-center rounded-full border border-line px-4 text-sm font-semibold aria-[current]:bg-button aria-[current]:text-button-text"
          >
            {c}
          </Link>
        ))}
      </nav>
      <ul className="peer flex flex-col gap-6" data-testid="posts">
        {posts.map((p) => (
          <li key={p.id} className="flex flex-col gap-1 border-b border-line pb-6">
            <span className="text-xs text-muted">
              {p.publishedAt!.toISOString().slice(0, 10)}
              {p.category && ` · ${p.category}`}
            </span>
            <h2 className="font-heading text-2xl">
              <Link href={`/blog/${p.slug}`} className="hover:underline">
                {p.title}
              </Link>
            </h2>
            <p className="text-muted">{p.excerpt}</p>
          </li>
        ))}
      </ul>
      <p className="hidden text-muted peer-empty:block">{t('blog.empty')}</p>
    </section>
  )
}
