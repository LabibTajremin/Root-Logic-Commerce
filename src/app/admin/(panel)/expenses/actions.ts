'use server'

import { toMinor } from '@/modules/shared'
import { act, type ActionState } from '../act'
import { unstage } from '../staged'

/** G1: one expense, with an optional receipt photo. */
export async function addExpense(_: ActionState, sent: FormData) {
  return act('settings.manage', async ({ expenses, media, store }) => {
    const form = await unstage(sent, media, store.id)
    const file = form.get('receipt')
    const receipt =
      file instanceof File && file.size > 0 ? new Uint8Array(await file.arrayBuffer()) : null
    const receiptId = receipt ? (await media.upload(store.id, 'product', receipt)).id : null
    await expenses.add(store.id, {
      category: String(form.get('category')) as 'other',
      amount: toMinor(Number(form.get('amount'))),
      spentOn: String(form.get('spentOn')),
      note: String(form.get('note')),
      recurring: form.get('recurring') === 'on',
      receiptId,
    })
  })
}

export async function removeExpense(_: ActionState, form: FormData) {
  return act('settings.manage', ({ expenses, store }) =>
    expenses.remove(store.id, String(form.get('id'))),
  )
}
