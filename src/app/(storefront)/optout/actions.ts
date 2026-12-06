'use server'

import { shopper } from '../shopper'

export type OptOutState = { done?: boolean; bad?: boolean }

/** H6: a confirmed tap, so link previews and prefetches never opt anyone out. */
export const optOut = async (_: OptOutState, form: FormData): Promise<OptOutState> => {
  const { marketing, store } = await shopper()
  return (await marketing.optOut(store.id, String(form.get('t')))) ? { done: true } : { bad: true }
}
