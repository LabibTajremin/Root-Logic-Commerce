'use server'

import { revalidateTag } from 'next/cache'
import { cookies } from 'next/headers'
import { DomainError } from '@/modules/shared'
import { THEME_PREVIEW_COOKIE, previewValue } from '@/server/preview'
import { runtime } from '@/server/runtime'
import { knownTheme } from '@/themes'
import { act } from '../act'

// FormData (not JSON args): keeps the request shape every other admin action uses.
export async function publishDesign(form: FormData) {
  return act('settings.manage', async ({ settings, store }) => {
    await settings.saveDesign(
      store.id,
      JSON.parse(String(form.get('design'))),
      Number(form.get('version')),
    )
    // Published: the store now shows the chosen theme to everyone, so the owner's preview ends.
    ;(await cookies()).delete(THEME_PREVIEW_COOKIE)
    revalidateTag(`store:${store.id}`, 'max')
  })
}

/** Owner-only: the storefront (and the editor's preview frame) renders this theme until publish or exit. */
export async function previewTheme(form: FormData) {
  return act('settings.manage', async ({ store }) => {
    const id = knownTheme(String(form.get('theme')))
    if (!id) throw new DomainError('design.unknownTheme')
    const { config } = await runtime()
    ;(await cookies()).set(THEME_PREVIEW_COOKIE, previewValue(config.authSecret, store.id, id), {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
    })
  })
}

export async function endThemePreview() {
  return act('settings.manage', async () => {
    ;(await cookies()).delete(THEME_PREVIEW_COOKIE)
  })
}
