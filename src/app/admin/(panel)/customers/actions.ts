'use server'

import { act, type ActionState } from '../act'

const str = (f: FormData, k: string) => String(f.get(k) ?? '')

/** F7: the customer's labels, typed as "vip, wholesale". */
export async function saveTags(_: ActionState, form: FormData) {
  return act('orders.manage', ({ crm, store }) =>
    crm.setTags(store.id, str(form, 'id'), str(form, 'tags')),
  )
}

export async function addNote(_: ActionState, form: FormData) {
  return act('orders.manage', ({ crm, store, actor }) =>
    crm.addNote(store.id, str(form, 'id'), { text: str(form, 'text') }, actor!.id),
  )
}

/** F5: a reminder on a customer or an order. */
export async function addFollowUp(_: ActionState, form: FormData) {
  return act('orders.manage', ({ crm, store, actor }) =>
    crm.addFollowUp(
      store.id,
      {
        dueOn: str(form, 'dueOn'),
        note: str(form, 'note'),
        customerId: str(form, 'customerId') || null,
        orderId: str(form, 'orderId') || null,
      },
      actor!.id,
    ),
  )
}

export async function toggleFollowUp(_: ActionState, form: FormData) {
  return act('orders.manage', ({ crm, store }) =>
    crm.setDone(store.id, str(form, 'id'), form.get('done') === '1'),
  )
}

/** F7 → D1: stop this phone ordering again. */
export async function blockCustomer(_: ActionState, form: FormData) {
  return act('orders.manage', async ({ crm, fraud, store }) => {
    const c = await crm.get(store.id, str(form, 'id'))
    await fraud.block(store.id, { kind: 'phone', value: c.phone, note: str(form, 'note') })
  })
}
