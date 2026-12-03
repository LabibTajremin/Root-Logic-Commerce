import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { breadcrumbLd, JsonLd } from '../../json-ld'
import { origin } from '../../origin'
import { RichText } from '../../rich-text'
import { storefront } from '../../storefront'

type Props = { params: Promise<{ slug: string }> }

const page = async (slug: string) => {
  const { pages, store } = await storefront()
  return (await pages.get(store.id, slug)) ?? notFound()
}

export const generateMetadata = async ({ params }: Props): Promise<Metadata> => ({
  title: (await page((await params).slug)).title,
})

export default async function CmsPage({ params }: Props) {
  const p = await page((await params).slug)
  const { t } = await storefront()
  return (
    <article className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-10">
      <JsonLd
        data={breadcrumbLd(await origin(), [
          { name: t('nav.home'), path: '/' },
          { name: p.title, path: `/page/${p.slug}` },
        ])}
      />
      <h1 className="font-heading text-3xl md:text-4xl">{p.title}</h1>
      <RichText body={p.body} />
    </article>
  )
}
