'use server'

import { act, type ActionState } from '../../act'

/** SUPER_ADMIN: this shop's own monthly cap for one AI feature (blank = plan default). */
export async function setAiCap(_: ActionState, form: FormData) {
  const raw = String(form.get('cap')).trim()
  return act('plans.manage', ({ aiUsage, store }) =>
    aiUsage.setCap(store.id, String(form.get('feature')), raw === '' ? null : Number(raw)),
  )
}
