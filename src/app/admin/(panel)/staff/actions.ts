'use server'

import { currentSettings } from '@/server/request'
import { act, type ActionState } from '../act'

/** F6: which staff get new and incomplete orders. */
export async function saveAutoAssign(_: ActionState, form: FormData) {
  return act('settings.manage', async ({ settings, store }) => {
    const { business, version } = await currentSettings()
    await settings.saveBusiness(
      store.id,
      {
        ...business,
        autoAssign: {
          orders: form.get('orders') === 'on',
          drafts: form.get('drafts') === 'on',
          staff: form.getAll('staff').map(String),
          away: form.getAll('away').map(String),
          sticky: form.get('sticky') === 'on',
        },
      },
      version,
    )
  })
}

/** F6: hand an order to someone else. */
export async function reassign(_: ActionState, form: FormData) {
  return act('orders.manage', ({ assign, store }) =>
    assign.set(
      store.id,
      'order',
      String(form.get('orderId')),
      String(form.get('phone')),
      String(form.get('userId')),
    ),
  )
}
