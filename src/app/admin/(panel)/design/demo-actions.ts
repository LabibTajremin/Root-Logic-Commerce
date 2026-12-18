'use server'

import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { revalidateTag } from 'next/cache'
import { themeDemo } from '@/themes'
import { act, type ActionState } from '../act'

/** One click: the chosen theme's sample products, categories and photos (once). */
export async function addThemeDemo(_: ActionState, form: FormData) {
  return act('settings.manage', async ({ catalog, media, store }) => {
    const items = await themeDemo(String(form.get('theme')))
    const added = await catalog.addDemoItems(store.id, items)
    for (const p of added) {
      // The photos ship with the theme (traced into the server build, see next.config.ts).
      const { file } = items.find((i) => i.name === p.name)!
      const m = await media.upload(store.id, 'product', await readFile(join(process.cwd(), file)))
      await media.attach(store.id, p.id, m.id)
    }
    revalidateTag(`store:${store.id}`, 'max')
  })
}

/** Removes every sample product; the owner's own products stay. */
export async function removeThemeDemo() {
  return act('settings.manage', async ({ catalog, store }) => {
    await catalog.removeDemo(store.id)
    revalidateTag(`store:${store.id}`, 'max')
  })
}
