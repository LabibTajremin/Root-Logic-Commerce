'use server'

import { authorize, isAllowed, type Actor, type Permission } from '@/modules/access'
import type { AssistantTable, Caller, Proposal } from '@/modules/ai'
import { isDomainError } from '@/modules/shared'
import { act, type ActionState } from '../../act'
import { adminContext } from '../../context'

export type Answer = {
  text?: string
  tables?: AssistantTable[]
  proposals?: Proposal[]
  error?: string
}

// actionPermission only names real permissions.
const callerOf = (actor: Actor, storeId: string): Caller => ({
  id: actor.id,
  can: (p) => isAllowed(actor, p as Permission, storeId),
})

/** I5: one request to the owner's assistant; changes come back as proposals only. */
export async function askAssistant(history: unknown): Promise<Answer> {
  const { assistant, store, actor, t } = await adminContext('orders.manage')
  try {
    authorize(actor, 'orders.manage', store.id)
    return await assistant.ask(store.id, callerOf(actor!, store.id), history)
  } catch (e) {
    if (!isDomainError(e)) console.error('[ai-assistant]', e)
    return { error: t(isDomainError(e) ? `error.${e.code}` : 'error.unexpected') }
  }
}

/** The owner's Confirm on a "check before it is done" card. */
export async function confirmAiAction(_: ActionState, form: FormData) {
  return act('orders.manage', ({ assistant, store, actor }) =>
    assistant.confirm(store.id, callerOf(actor!, store.id), String(form.get('id'))),
  )
}

export async function cancelAiAction(_: ActionState, form: FormData) {
  return act('orders.manage', ({ assistant, store }) =>
    assistant.cancel(store.id, String(form.get('id'))),
  )
}
