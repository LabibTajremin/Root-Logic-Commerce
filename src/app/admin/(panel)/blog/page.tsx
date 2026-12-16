import type { Metadata } from 'next'
import Link from 'next/link'
import { isUuid } from '@/modules/shared'
import { ActionForm } from '@/ui/action-form'
import { Badge, Card } from '@/ui/primitives'
import { adminContext } from '../context'
import { Locked } from '../locked'
import { removePost, savePost } from './actions'
import { FieldHint, HintedField } from '../field-hint'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Blog' }

const field = 'min-h-11 rounded-control border border-line bg-surface px-3 font-normal'
const label = 'flex flex-col gap-1 text-sm font-semibold'

/** B14: the post list, and the editor for a new post or `?edit=<id>`. */
export default async function BlogAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string }>
}) {
  const [{ t, blog, catalog, features, store }, { edit = '' }] = await Promise.all([
    adminContext('products.manage'),
    searchParams,
  ])
  if (!(await features.isOn(store.id, 'blog')))
    return <Locked title={t('blog.title')} text={t('blog.locked')} t={t} />
  const [posts, products, p] = await Promise.all([
    blog.all(store.id),
    catalog.listProducts(store.id, { status: 'active' }),
    isUuid(edit) ? blog.byId(store.id, edit) : null,
  ])
  return (
    <>
      <PageTitle id="blog" />
      <Card>
        <ActionForm key={p?.id ?? 'new'} action={savePost} className="flex flex-col gap-3">
          <h2 className="font-heading text-xl">{p ? t('blog.edit') : t('blog.new')}</h2>
          <input type="hidden" name="id" value={p?.id ?? ''} />
          <HintedField
            id="blog-title"
            help="blog.title"
            label={t('blog.postTitle')}
            className={label}
          >
            <input
              id="blog-title"
              name="title"
              required
              maxLength={200}
              defaultValue={p?.title}
              className={field}
            />
          </HintedField>
          <HintedField id="blog-slug" help="blog.slug" label={t('blog.slug')} className={label}>
            <input
              id="blog-slug"
              name="slug"
              maxLength={80}
              defaultValue={p?.slug}
              pattern="[a-z0-9\-]*"
              className={field}
            />
          </HintedField>
          <HintedField
            id="blog-category"
            help="blog.category"
            label={t('blog.category')}
            className={label}
          >
            <input
              id="blog-category"
              name="category"
              maxLength={60}
              defaultValue={p?.category}
              className={field}
            />
          </HintedField>
          <HintedField
            id="blog-excerpt"
            help="blog.excerpt"
            label={t('blog.excerpt')}
            className={label}
          >
            <textarea
              id="blog-excerpt"
              name="excerpt"
              rows={2}
              maxLength={300}
              defaultValue={p?.excerpt}
              className={`${field} py-2`}
            />
          </HintedField>
          <HintedField id="blog-body" help="blog.body" label={t('blog.body')} className={label}>
            <textarea
              id="blog-body"
              name="body"
              rows={12}
              defaultValue={p?.body}
              className={`${field} py-2`}
            />
            <span className="font-normal text-muted">{t('blog.formatHelp')}</span>
          </HintedField>
          <fieldset className="flex flex-col gap-1">
            <legend className="flex items-center gap-1 text-sm font-semibold">
              {t('blog.products')}
              <FieldHint id="blog.productIds" />
            </legend>
            <div className="flex max-h-48 flex-col gap-1 overflow-y-auto">
              {products.map((x) => (
                <label key={x.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="productIds"
                    value={x.id}
                    defaultChecked={p?.productIds.includes(x.id)}
                    className="size-5"
                  />
                  {x.name}
                </label>
              ))}
            </div>
          </fieldset>
          <HintedField
            id="blog-seoTitle"
            help="blog.seoTitle"
            label={t('field.seoTitle')}
            className={label}
          >
            <input
              id="blog-seoTitle"
              name="seoTitle"
              maxLength={70}
              defaultValue={p?.seoTitle}
              className={field}
            />
          </HintedField>
          <HintedField
            id="blog-seoDescription"
            help="blog.seoDescription"
            label={t('field.seoDescription')}
            className={label}
          >
            <input
              id="blog-seoDescription"
              name="seoDescription"
              maxLength={170}
              defaultValue={p?.seoDescription}
              className={field}
            />
          </HintedField>
          <div className="flex items-center gap-2 text-sm">
            <input
              id="blog-published"
              type="checkbox"
              name="published"
              defaultChecked={!!p?.publishedAt}
              className="size-5"
            />
            <label htmlFor="blog-published">{t('blog.published')}</label>
            <FieldHint id="blog.published" anchor="blog-published" />
          </div>
          <button className="min-h-11 w-fit rounded-control bg-button px-4 font-semibold text-button-text">
            {t('common.save')}
          </button>
        </ActionForm>
      </Card>
      <Card>
        <ul className="peer flex flex-col gap-2" data-testid="blog-posts">
          {posts.map((x) => (
            <li
              key={x.id}
              className="flex flex-wrap items-center gap-2 border-b border-line pb-2 text-sm"
            >
              <Link href={`/admin/blog?edit=${x.id}`} className="font-semibold underline">
                {x.title}
              </Link>
              <Badge tone={x.publishedAt ? 'success' : 'neutral'}>
                {x.publishedAt ? t('blog.live') : t('blog.draft')}
              </Badge>
              <span className="text-muted">/blog/{x.slug}</span>
              <ActionForm action={removePost} className="ml-auto">
                <input type="hidden" name="id" value={x.id} />
                <button
                  aria-label={`${t('blog.delete')}: ${x.title}`}
                  className="min-h-11 px-2 text-danger underline"
                >
                  {t('blog.delete')}
                </button>
              </ActionForm>
            </li>
          ))}
        </ul>
        <p className="hidden text-sm text-muted peer-empty:block">{t('blog.none')}</p>
      </Card>
    </>
  )
}
