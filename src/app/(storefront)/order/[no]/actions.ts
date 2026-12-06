'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { PLACED_COOKIE, readPreview } from '@/server/preview'
import { runtime } from '@/server/runtime'
import { origin } from '../../origin'
import { shopper } from '../../shopper'

/** C11: "Pay now" on the thank-you page — only in the browser that placed the order. */
export const payDue = async (form: FormData) => {
  const [{ payments, store }, { config }, jar, base] = await Promise.all([
    shopper(),
    runtime(),
    cookies(),
    origin(),
  ])
  const no = String(form.get('no'))
  const [placed] = (
    readPreview(config.authSecret, store.id, jar.get(PLACED_COOKIE)?.value) ?? ''
  ).split(':')
  const o = placed === no ? await payments.payable(store.id, Number(no)) : null
  redirect(o ? await payments.start(store.id, o, base) : `/order/${no}`)
}
