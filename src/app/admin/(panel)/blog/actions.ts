'use server'

import { act, type ActionState } from '../act'

/** B14: create or edit a post; empty slug follows the title. */
export async function savePost(_: ActionState, form: FormData) {
  return act('products.manage', async ({ blog, store }) => {
    const id = String(form.get('id')) || null
    await blog.save(
      store.id,
      {
        title: String(form.get('title')),
        slug: String(form.get('slug')),
        excerpt: String(form.get('excerpt')),
        body: String(form.get('body')),
        category: String(form.get('category')),
        productIds: form.getAll('productIds').map(String),
        seoTitle: String(form.get('seoTitle')),
        seoDescription: String(form.get('seoDescription')),
        published: form.get('published') === 'on',
      },
      id,
    )
    return '/admin/blog'
  })
}

export async function removePost(_: ActionState, form: FormData) {
  return act('products.manage', ({ blog, store }) => blog.remove(store.id, String(form.get('id'))))
}
