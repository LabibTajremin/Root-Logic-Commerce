'use server'

import { toMinor } from '@/modules/shared'
import { act, type ActionState } from '../act'

/** F9: a worker's salary, shift, grace, break allowance and daily target. */
export async function saveProfile(_: ActionState, form: FormData) {
  return act('settings.manage', ({ office, store }) =>
    office.saveProfile(store.id, {
      userId: String(form.get('userId')),
      salary: toMinor(Number(form.get('salary'))),
      shiftStart: String(form.get('shiftStart')),
      shiftEnd: String(form.get('shiftEnd')),
      graceMinutes: Number(form.get('graceMinutes')),
      breakMinutes: Number(form.get('breakMinutes')),
      dailyTarget: Number(form.get('dailyTarget')),
    }),
  )
}

/** F9: approve or reject a request (the button's value). */
export async function decideRequest(_: ActionState, form: FormData) {
  return act('settings.manage', ({ office, store, actor }) =>
    office.decide(store.id, String(form.get('id')), form.get('answer') === 'approve', actor!.id),
  )
}
