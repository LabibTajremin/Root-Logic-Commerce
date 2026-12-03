'use server'

import { toMinor } from '@/modules/shared'
import { act, type ActionState } from '../act'
import { LINES } from './lines'

/** G4: a supplier to buy from. */
export async function addSupplier(_: ActionState, form: FormData) {
  return act('stock.manage', async ({ purchases, store }) => {
    await purchases.addSupplier(store.id, {
      name: String(form.get('name')),
      phone: String(form.get('phone')),
      note: String(form.get('note')),
    })
  })
}

/** G4: a purchase order; empty rows of the form are skipped. */
export async function orderPurchase(_: ActionState, form: FormData) {
  return act('stock.manage', async ({ purchases, store }) => {
    const lines = Array.from({ length: LINES }, (_, i) => ({
      productId: String(form.get(`product.${i}`)),
      quantity: Number(form.get(`qty.${i}`)),
      unitCost: toMinor(Number(form.get(`cost.${i}`))),
    })).filter((l) => l.productId)
    await purchases.order(store.id, {
      supplierId: String(form.get('supplierId')),
      note: String(form.get('note')),
      lines,
    })
  })
}

export async function receivePurchase(_: ActionState, form: FormData) {
  return act('stock.manage', ({ purchases, store, actor }) =>
    purchases.receive(store.id, String(form.get('id')), actor!.id),
  )
}

export async function cancelPurchase(_: ActionState, form: FormData) {
  return act('stock.manage', ({ purchases, store }) =>
    purchases.cancel(store.id, String(form.get('id'))),
  )
}

/** G4: money paid to a supplier (lowers what is owed). */
export async function paySupplier(_: ActionState, form: FormData) {
  return act('stock.manage', async ({ purchases, store }) => {
    await purchases.pay(store.id, {
      supplierId: String(form.get('supplierId')),
      amount: toMinor(Number(form.get('amount'))),
      paidOn: String(form.get('paidOn')),
      note: String(form.get('note')),
    })
  })
}
