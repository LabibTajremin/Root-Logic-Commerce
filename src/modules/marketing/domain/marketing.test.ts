import { describe, expect, it } from 'vitest'
import { campaignCost, fill, reviewRequestSchema, segmentSchema, smsParts } from './marketing'

describe('marketing domain', () => {
  it('counts SMS parts for plain and Bangla text', () => {
    expect(smsParts('a'.repeat(160))).toBe(1)
    expect(smsParts('a'.repeat(161))).toBe(2)
    expect(smsParts('আ'.repeat(70))).toBe(1)
    expect(smsParts('আ'.repeat(71))).toBe(2)
  })
  it('estimates cost per channel', () => {
    expect(campaignCost('sms', 'a'.repeat(161), 10)).toBe(700)
    expect(campaignCost('whatsapp', 'x', 10)).toBe(900)
    expect(campaignCost('email', 'x', 10)).toBe(0)
  })
  it('fills known placeholders only', () => {
    expect(fill('{name} at {store} {x}', { name: 'Asha', store: 'Tea' })).toBe('Asha at Tea {x}')
  })
  it('defaults segments and review requests', () => {
    expect(segmentSchema.parse({ tags: [' VIP '] })).toEqual({
      tags: ['vip'],
      orderedWithinDays: null,
      quietForDays: null,
      productId: null,
      district: '',
    })
    expect(reviewRequestSchema.parse({})).toEqual({ on: false, days: 3 })
  })
})
