'use server'

import { act, type ActionState } from '../act'
import { campaignFrom, type CampaignQuery } from './segment'

const query = (form: FormData) =>
  Object.fromEntries(
    ['channel', 'body', 'tags', 'within', 'quiet', 'product', 'district'].map((k) => [
      k,
      String(form.get(k) ?? ''),
    ]),
  ) as CampaignQuery

/** H6: schedule a campaign; the time is typed in Bangladesh time. */
export async function scheduleCampaign(_: ActionState, form: FormData) {
  return act('settings.manage', async ({ marketing, store }) => {
    const c = campaignFrom(query(form))
    await marketing.schedule(store.id, {
      ...c,
      name: String(form.get('name')),
      sendAt: new Date(`${String(form.get('sendAt'))}+06:00`),
    })
    return '/admin/campaigns'
  })
}

export async function cancelCampaign(_: ActionState, form: FormData) {
  return act('settings.manage', ({ marketing, store }) =>
    marketing.cancel(store.id, String(form.get('id'))),
  )
}
