import { z } from 'zod'
import { slugify } from '@/modules/catalog'
import { DomainError, validate } from '@/modules/shared'

/** B14: a blog post; the body uses the same simple formatting as the shop's pages. */
export const postInput = z.object({
  title: z.string().trim().min(1).max(200),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]*$/)
    .max(80)
    .default(''),
  excerpt: z.string().trim().max(300).default(''),
  body: z.string().max(20_000).default(''),
  category: z.string().trim().max(60).default(''),
  productIds: z.array(z.uuid()).max(8).default([]),
  seoTitle: z.string().trim().max(70).default(''),
  seoDescription: z.string().trim().max(170).default(''),
  published: z.boolean().default(false),
})
export type PostInput = z.input<typeof postInput>

export type Post = Omit<z.output<typeof postInput>, 'published'> & {
  id: string
  slug: string
  publishedAt: Date | null
  updatedAt: Date
}

export type BlogRepo = {
  list(storeId: string, f: { published?: boolean; category?: string }): Promise<Post[]>
  get(storeId: string, by: { id: string } | { slug: string }): Promise<Post | null>
  slugTaken(storeId: string, slug: string, exceptId: string | null): Promise<boolean>
  insert(storeId: string, p: Omit<Post, 'id' | 'updatedAt'>): Promise<string>
  update(storeId: string, id: string, p: Omit<Post, 'id' | 'updatedAt'>): Promise<void>
  remove(storeId: string, id: string): Promise<boolean>
}

/** B14: posts, categories, SEO and product links. */
export const createBlog = ({
  repo,
  now = () => new Date(),
}: {
  repo: BlogRepo
  now?: () => Date
}) => {
  const slugFor = async (storeId: string, wanted: string, title: string, id: string | null) => {
    const base = wanted || slugify(title) || 'post'
    let slug = base
    for (let n = 2; await repo.slugTaken(storeId, slug, id); n++) slug = `${base}-${n}`
    return slug
  }
  return {
    /** Published posts, newest first (the shop's /blog). */
    published: (storeId: string, category?: string) =>
      repo.list(storeId, { published: true, category: category || undefined }),
    all: (storeId: string) => repo.list(storeId, {}),
    /** A published post by its address, or null. */
    async bySlug(storeId: string, slug: string) {
      const p = await repo.get(storeId, { slug })
      return p?.publishedAt ? p : null
    },
    byId: (storeId: string, id: string) => repo.get(storeId, { id }),
    /** Categories in use on published posts. */
    async categories(storeId: string) {
      const posts = await repo.list(storeId, { published: true })
      return [...new Set(posts.map((p) => p.category).filter(Boolean))].sort()
    },
    async save(storeId: string, input: PostInput, id: string | null = null) {
      const d = validate(postInput, input)
      const before = id ? await repo.get(storeId, { id }) : null
      if (id && !before) throw new DomainError('post.not_found')
      const { published, ...rest } = d
      const post = {
        ...rest,
        slug: await slugFor(storeId, d.slug, d.title, id),
        // Publishing keeps the first publish date; unpublishing clears it.
        publishedAt: published ? (before?.publishedAt ?? now()) : null,
      }
      if (id) return repo.update(storeId, id, post).then(() => id)
      return repo.insert(storeId, post)
    },
    async remove(storeId: string, id: string) {
      if (!(await repo.remove(storeId, id))) throw new DomainError('post.not_found')
    },
  }
}

export type Blog = ReturnType<typeof createBlog>
