'use server'

import { act, type ActionState } from '../act'

/** J7: Root Logic Lab sets (or clears) a help topic's video guide. */
export async function saveGuide(_: ActionState, form: FormData) {
  return act('plans.manage', ({ guides }) =>
    guides.set(String(form.get('topic')), String(form.get('url'))),
  )
}
