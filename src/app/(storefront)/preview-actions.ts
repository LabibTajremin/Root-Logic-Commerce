'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { PREVIEW_COOKIE, THEME_PREVIEW_COOKIE } from '@/server/preview'

export async function exitPreview() {
  ;(await cookies()).delete(PREVIEW_COOKIE)
  redirect('/admin/layouts')
}

export async function exitThemePreview() {
  ;(await cookies()).delete(THEME_PREVIEW_COOKIE)
  redirect('/admin/design')
}
