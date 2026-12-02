import { and, desc, eq, isNotNull, ne, type SQL } from 'drizzle-orm'
import type { BlogRepo } from '@/modules/blog'
import type { Db } from '../client'
import { blogPosts } from '../schema'

const cols = {
  id: blogPosts.id,
  slug: blogPosts.slug,
  title: blogPosts.title,
  excerpt: blogPosts.excerpt,
  body: blogPosts.body,
  category: blogPosts.category,
  productIds: blogPosts.productIds,
  seoTitle: blogPosts.seoTitle,
  seoDescription: blogPosts.seoDescription,
  publishedAt: blogPosts.publishedAt,
  updatedAt: blogPosts.updatedAt,
}

export const createBlogRepo = (db: Db): BlogRepo => ({
  list: (storeId, f) =>
    db
      .select(cols)
      .from(blogPosts)
      .where(
        and(
          eq(blogPosts.storeId, storeId),
          f.published ? isNotNull(blogPosts.publishedAt) : undefined,
          f.category ? eq(blogPosts.category, f.category) : undefined,
        ),
      )
      .orderBy(desc(blogPosts.publishedAt), desc(blogPosts.updatedAt)),
  async get(storeId, by) {
    const where: SQL = 'id' in by ? eq(blogPosts.id, by.id) : eq(blogPosts.slug, by.slug)
    const [p] = await db
      .select(cols)
      .from(blogPosts)
      .where(and(eq(blogPosts.storeId, storeId), where))
    return p ?? null
  },
  async slugTaken(storeId, slug, exceptId) {
    const [p] = await db
      .select({ id: blogPosts.id })
      .from(blogPosts)
      .where(
        and(
          eq(blogPosts.storeId, storeId),
          eq(blogPosts.slug, slug),
          exceptId ? ne(blogPosts.id, exceptId) : undefined,
        ),
      )
    return !!p
  },
  async insert(storeId, p) {
    const [row] = await db
      .insert(blogPosts)
      .values({ storeId, ...p })
      .returning({ id: blogPosts.id })
    return row!.id
  },
  async update(storeId, id, p) {
    await db
      .update(blogPosts)
      .set({ ...p, updatedAt: new Date() })
      .where(and(eq(blogPosts.storeId, storeId), eq(blogPosts.id, id)))
  },
  async remove(storeId, id) {
    const done = await db
      .delete(blogPosts)
      .where(and(eq(blogPosts.storeId, storeId), eq(blogPosts.id, id)))
      .returning({ id: blogPosts.id })
    return done.length > 0
  },
})
