'use server'

import { actionError } from '../../action-error'
import { shopper } from '../../shopper'

export type NotifyState = { done?: boolean; error?: string }

/** A14: "Tell me when it is back" for a sold-out product. */
export const notifyMe = async (_: NotifyState, form: FormData): Promise<NotifyState> => {
  const { alerts, store, t } = await shopper()
  try {
    await alerts.subscribe(store.id, String(form.get('productId')), String(form.get('phone')))
    return { done: true }
  } catch (e) {
    return actionError(t, e, 'notify')
  }
}
