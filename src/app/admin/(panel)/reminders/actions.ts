'use server'

import { reviewRequestSchema } from '@/modules/marketing'
import { validate } from '@/modules/shared'
import { currentSettings } from '@/server/request'
import { act, type ActionState } from '../act'

/** H7: "remind after N days" for one product; empty turns it off. */
export async function saveReorderRule(_: ActionState, form: FormData) {
  return act('settings.manage', ({ marketing, store }) =>
    marketing.setRule(store.id, String(form.get('productId')), String(form.get('days'))),
  )
}

/** H8: ask buyers for a review N days after delivery. */
export async function saveReviewRequests(_: ActionState, form: FormData) {
  return act('settings.manage', async ({ settings, store }) => {
    const { business, version } = await currentSettings()
    const reviewRequests = validate(reviewRequestSchema, {
      on: form.get('on') === 'on',
      days: form.get('days'),
    })
    await settings.saveBusiness(store.id, { ...business, reviewRequests }, version)
  })
}
