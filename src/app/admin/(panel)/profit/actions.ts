'use server'

import { toMinor } from '@/modules/shared'
import { act, type ActionState } from '../act'

const num = (f: FormData, k: string) => Number(f.get(k) || 0)
const taka = (f: FormData, k: string) => toMinor(num(f, k))

/** G2: calculate, keep it in the history and show it. */
export async function saveCalc(_: ActionState, form: FormData) {
  return act('settings.manage', async ({ profit, store }) => {
    const id = await profit.save(store.id, {
      name: String(form.get('name')),
      category: String(form.get('category')),
      cost: taka(form, 'cost'),
      price: taka(form, 'price'),
      marketingPerOrder: taka(form, 'marketingPerOrder'),
      fixedPerUnit: taka(form, 'fixedPerUnit'),
      deliveryIncome: taka(form, 'deliveryIncome'),
      returnLoss: taka(form, 'returnLoss'),
      targetDelivered: num(form, 'targetDelivered'),
      cancelPct: num(form, 'cancelPct'),
      returnPct: num(form, 'returnPct'),
      note: String(form.get('note')),
    })
    return `/admin/profit?id=${id}`
  })
}

export async function removeCalc(_: ActionState, form: FormData) {
  return act('settings.manage', ({ profit, store }) =>
    profit.remove(store.id, String(form.get('id'))),
  )
}
