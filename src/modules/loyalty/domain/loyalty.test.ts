import { describe, expect, it } from 'vitest'
import { formatCode, normalizeCode, pointsEarned, pointsSchema, pointsSpend } from './loyalty'

describe('loyalty domain', () => {
  it('codes ignore case, spaces and dashes', () => {
    expect(normalizeCode(' abcd-efgh 2345 ')).toBe('ABCDEFGH2345')
    expect(formatCode('ABCDEFGH2345')).toBe('ABCD-EFGH-2345')
  })
  it('earns per full ৳100 and spends at the point value', () => {
    const r = pointsSchema.parse({ earnPer100: 2, pointValue: 50 })
    expect(pointsEarned(25_999, r)).toBe(4)
    expect(pointsSpend(10, 100_000, r)).toEqual({ amount: 500, points: 10 })
    expect(pointsSpend(10, 120, r)).toEqual({ amount: 120, points: 3 })
    expect(pointsSpend(0, 120, r)).toEqual({ amount: 0, points: 0 })
    expect(pointsSchema.parse({})).toEqual({
      on: false,
      earnPer100: 1,
      pointValue: 100,
      expiryDays: 365,
    })
  })
})
