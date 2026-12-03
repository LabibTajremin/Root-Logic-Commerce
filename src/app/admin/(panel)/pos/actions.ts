'use server'

import type { PosMethod } from '@/modules/orders'
import { toMinor } from '@/modules/shared'
import { act, type ActionState } from '../act'

/** G5: start a shift with the cash in the drawer. */
export async function openShift(_: ActionState, form: FormData) {
  return act('orders.manage', ({ pos, store, actor }) =>
    pos.open(store.id, actor!.id, toMinor(Number(form.get('openingCash')))),
  )
}

/** G5: one counter sale (the cart arrives as JSON); then the receipt for it. */
export async function sell(_: ActionState, form: FormData) {
  return act('orders.manage', async ({ pos, store, actor }) => {
    const done = await pos.sell(store.id, actor!.id, {
      items: JSON.parse(String(form.get('lines'))),
      discount: toMinor(Number(form.get('discount'))),
      method: String(form.get('method')) as PosMethod,
      phone: String(form.get('phone')),
      name: String(form.get('name')),
    })
    return `/admin/pos?sold=${done.id}`
  })
}

/** G5: count the drawer and close the shift. */
export async function closeShift(_: ActionState, form: FormData) {
  return act('orders.manage', async ({ pos, store, actor }) => {
    const r = await pos.close(store.id, actor!.id, toMinor(Number(form.get('countedCash'))))
    return `/admin/pos?closed=${r.difference}`
  })
}
