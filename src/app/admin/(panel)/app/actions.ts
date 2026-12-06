'use server'

import { pwaSchema } from '@/modules/pwa'
import { validate } from '@/modules/shared'
import { currentSettings } from '@/server/request'
import { act, type ActionState } from '../act'

/** J6: the app's short name and the Android app's package and signing fingerprints. */
export async function savePwa(_: ActionState, form: FormData) {
  return act('settings.manage', async ({ settings, store }) => {
    const { business, version } = await currentSettings()
    const pwa = validate(pwaSchema, {
      shortName: String(form.get('shortName')),
      androidPackage: String(form.get('androidPackage')),
      androidFingerprints: String(form.get('androidFingerprints')),
    })
    await settings.saveBusiness(store.id, { ...business, pwa }, version)
  })
}
