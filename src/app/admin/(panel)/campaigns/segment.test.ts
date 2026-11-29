import { describe, expect, it } from 'vitest'
import { campaignFrom } from './segment'

describe('campaignFrom', () => {
  it('reads the check-reach fields', () => {
    expect(
      campaignFrom({
        channel: 'email',
        body: 'Hi',
        tags: 'vip, , wholesale',
        within: '30',
        quiet: '',
        product: 'p1',
        district: 'Sylhet',
      }),
    ).toEqual({
      channel: 'email',
      body: 'Hi',
      segment: {
        tags: ['vip', 'wholesale'],
        orderedWithinDays: '30',
        quietForDays: null,
        productId: 'p1',
        district: 'Sylhet',
      },
    })
  })
  it('defaults an empty form to SMS to everyone', () => {
    expect(
      campaignFrom({
        channel: 'fax',
        body: undefined,
        tags: undefined,
        within: undefined,
        quiet: undefined,
        product: undefined,
        district: undefined,
      }),
    ).toEqual({
      channel: 'sms',
      body: '',
      segment: {
        tags: [],
        orderedWithinDays: null,
        quietForDays: null,
        productId: null,
        district: '',
      },
    })
  })
})
