'use server'

import { autoCallSchema } from '@/modules/auto-call'
import { validate } from '@/modules/shared'
import { currentSettings } from '@/server/request'
import { act, type ActionState } from '../act'

/** F10: calling on/off, the script and the provider (token sealed; empty keeps it). */
export async function saveAutoCall(_: ActionState, form: FormData) {
  return act('settings.manage', async ({ settings, secrets, store }) => {
    const { business, version } = await currentSettings()
    const typed = String(form.get('token')).trim()
    const autoCall = validate(autoCallSchema, {
      on: form.get('on') === 'on',
      script: String(form.get('script')),
      providerUrl: String(form.get('providerUrl')).trim(),
      token: typed ? secrets.seal(typed) : business.autoCall.token,
    })
    await settings.saveBusiness(store.id, { ...business, autoCall }, version)
  })
}
