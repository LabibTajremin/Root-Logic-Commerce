'use server'

import { currentSettings } from '@/server/request'
import { act, type ActionState } from '../act'

/** G3: when and where the daily summary goes. */
export async function saveDailySummary(_: ActionState, form: FormData) {
  return act('settings.manage', async ({ settings, store }) => {
    const { business, version } = await currentSettings()
    await settings.saveBusiness(
      store.id,
      {
        ...business,
        dailySummary: {
          on: form.get('on') === 'on',
          time: String(form.get('time')),
          channel: String(form.get('channel')),
          to: String(form.get('to')),
        },
      },
      version,
    )
  })
}
