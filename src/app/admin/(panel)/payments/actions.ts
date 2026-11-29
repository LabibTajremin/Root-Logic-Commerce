'use server'

import { paymentProviders, paymentSettingsSchema } from '@/modules/payments'
import { toMinor, validate } from '@/modules/shared'
import { currentSettings } from '@/server/request'
import { act, type ActionState } from '../act'
import { keyFields } from './fields'

/** C11: gateway, how shoppers pay and the gateway keys (sealed; empty keeps the saved ones). */
export async function savePayments(_: ActionState, form: FormData) {
  return act('settings.manage', async ({ settings, payments, store }) => {
    const { business, version } = await currentSettings()
    const saved = business.payments.keys
    const keys = Object.fromEntries(
      paymentProviders.map((p) => [
        p,
        payments.sealKeys(
          p,
          Object.fromEntries(keyFields[p].map((k) => [k, String(form.get(`${p}.${k}`) ?? '')])),
          saved[p],
        ),
      ]),
    )
    const s = validate(paymentSettingsSchema, {
      provider: form.get('provider'),
      mode: form.get('mode'),
      advance: form.get('advance'),
      fixedAmount: toMinor(Number(form.get('fixedAmount'))),
      sandbox: form.get('sandbox') === 'on',
      keys,
    })
    await settings.saveBusiness(store.id, { ...business, payments: s }, version)
  })
}
