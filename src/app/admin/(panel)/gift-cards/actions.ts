'use server'

import { pointsSchema } from '@/modules/loyalty'
import { toMinor, validate } from '@/modules/shared'
import { currentSettings } from '@/server/request'
import { act, type ActionState } from '../act'

/** C8: issue a card (or record one sold) for an amount. */
export async function issueGiftCard(_: ActionState, form: FormData) {
  return act('settings.manage', async ({ loyalty, store }) => {
    await loyalty.issue(store.id, {
      amount: toMinor(Number(form.get('amount'))),
      note: String(form.get('note')),
      expiresOn: String(form.get('expiresOn')) || null,
    })
  })
}

/** C9: how points are earned, what they are worth and when they lapse. */
export async function savePoints(_: ActionState, form: FormData) {
  return act('settings.manage', async ({ settings, store }) => {
    const { business, version } = await currentSettings()
    const points = validate(pointsSchema, {
      on: form.get('on') === 'on',
      earnPer100: form.get('earnPer100'),
      pointValue: toMinor(Number(form.get('pointValue'))),
      expiryDays: form.get('expiryDays'),
    })
    await settings.saveBusiness(store.id, { ...business, points }, version)
  })
}
