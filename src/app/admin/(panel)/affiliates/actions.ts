'use server'

import { act, type ActionState } from '../act'

/** H9: a new affiliate with their commission percent. */
export async function addAffiliate(_: ActionState, form: FormData) {
  return act('settings.manage', ({ affiliates, store }) =>
    affiliates.add(store.id, {
      name: String(form.get('name')),
      phone: String(form.get('phone')),
      commissionPct: Number(form.get('commissionPct')),
    }),
  )
}

/** H9: pay out everything approved for one affiliate. */
export async function payAffiliate(_: ActionState, form: FormData) {
  return act('settings.manage', async ({ affiliates, store }) => {
    await affiliates.payOut(store.id, String(form.get('id')))
  })
}
