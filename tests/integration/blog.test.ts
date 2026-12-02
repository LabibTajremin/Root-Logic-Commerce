import { describe, expect, it } from 'vitest'
import { createBlog } from '@/modules/blog'
import { createBlogRepo } from '@/infrastructure/db/repositories/blog-repo'
import { createContainer } from '@/server/container'
import { createTestDb } from '../fixtures/db'
import { seedStore, testConfig } from '../fixtures/store'

describe('blog (B14)', () => {
  it('drafts, publishes once, unique slugs, categories, per shop', async () => {
    const db = await createTestDb()
    const [store, other] = [await seedStore(db), await seedStore(db, 'other')]
    let now = new Date('2026-11-20T10:00:00Z')
    const b = createBlog({ repo: createBlogRepo(db), now: () => now })
    await expect(b.save(store, { title: ' ' })).rejects.toThrow()
    const a = await b.save(store, { title: 'চা কীভাবে রাখবেন', category: 'Care', published: true })
    const c = await b.save(store, { title: 'চা কীভাবে রাখবেন', excerpt: 'Two' })
    await b.save(other, { title: 'Theirs', published: true })
    const [first, second] = [(await b.byId(store, a))!, (await b.byId(store, c))!]
    expect(first).toMatchObject({ slug: 'cha-kibhabe-rakhoben', category: 'Care' })
    expect(second.slug).toBe('cha-kibhabe-rakhoben-2')
    expect(first.publishedAt).toEqual(now)
    expect(second.publishedAt).toBeNull()
    expect(await b.bySlug(store, second.slug)).toBeNull()
    expect(await b.bySlug(store, 'nope')).toBeNull()
    expect((await b.bySlug(store, first.slug))!.id).toBe(a)

    // Editing keeps the first publish date and its own slug; unpublishing clears the date.
    now = new Date('2026-11-25T10:00:00Z')
    await b.save(store, { title: 'Keeping tea fresh', slug: first.slug, published: true }, a)
    expect((await b.byId(store, a))!.publishedAt).toEqual(new Date('2026-11-20T10:00:00Z'))
    await b.save(
      store,
      { title: 'Gift ideas', slug: 'gifts', category: 'Gifts', published: true },
      c,
    )
    expect((await b.published(store)).map((p) => p.slug)).toEqual(['gifts', 'cha-kibhabe-rakhoben'])
    expect((await b.published(store, 'Gifts')).map((p) => p.slug)).toEqual(['gifts'])
    expect(await b.categories(store)).toEqual(['Gifts'])
    await b.save(store, { title: 'Keeping tea fresh', slug: first.slug, published: false }, a)
    expect((await b.byId(store, a))!.publishedAt).toBeNull()
    expect((await b.all(store)).length).toBe(2)
    await expect(
      b.save(store, { title: 'x' }, '00000000-0000-0000-0000-000000000000'),
    ).rejects.toThrow('post.not_found')
    await b.remove(store, a)
    await expect(b.remove(store, a)).rejects.toThrow('post.not_found')
    expect(await b.save(store, { title: '!!!' })).toBeTruthy()
    expect((await b.all(store)).map((p) => p.slug)).toContain('post')
    const k = createContainer({
      config: testConfig(),
      db,
      onEventError: (e) => {
        throw e
      },
    })
    expect(await k.blog.published(other)).toHaveLength(1)
    // Without a clock it stamps the real time.
    const live = await k.blog.save(store, { title: 'Now', published: true })
    expect((await k.blog.byId(store, live))!.publishedAt).toBeInstanceOf(Date)
  })
})
