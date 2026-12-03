'use server'

import { toMinor } from '@/modules/shared'
import { act, type ActionState } from '../act'

type Step = 'clockIn' | 'breakStart' | 'breakEnd' | 'clockOut'

/** F9: one of clock in, start break, end break, clock out (the button's value). */
export async function attend(_: ActionState, form: FormData) {
  return act('orders.manage', ({ office, store, actor }) =>
    office[String(form.get('step')) as Step](store.id, actor!.id),
  )
}

export async function sendReport(_: ActionState, form: FormData) {
  return act('orders.manage', ({ office, store, actor }) =>
    office.report(store.id, actor!.id, String(form.get('text'))),
  )
}

/** F9: leave, an advance on salary, or something else, for the owner to approve. */
export async function sendRequest(_: ActionState, form: FormData) {
  return act('orders.manage', ({ office, store, actor }) =>
    office.request(store.id, actor!.id, {
      kind: String(form.get('kind')) as 'leave',
      fromDay: String(form.get('fromDay')),
      toDay: String(form.get('toDay')),
      amount: toMinor(Number(form.get('amount'))),
      note: String(form.get('note')),
    }),
  )
}
