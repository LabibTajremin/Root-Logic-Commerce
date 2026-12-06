import { describe, expect, it } from 'vitest'
import { autoAssignSchema, pickStaff, rate } from './assign'

const rule = (o: Partial<ReturnType<typeof autoAssignSchema.parse>> = {}) =>
  autoAssignSchema.parse({ orders: true, staff: ['a', 'b', 'c'], ...o })

describe('auto-assign (F6)', () => {
  it('gives the next order to whoever has fewest today, keeping returning customers', () => {
    expect(pickStaff(rule(), new Map(), null)).toBe('a')
    expect(
      pickStaff(
        rule(),
        new Map([
          ['a', 2],
          ['b', 1],
          ['c', 1],
        ]),
        null,
      ),
    ).toBe('b')
    expect(pickStaff(rule(), new Map([['a', 5]]), 'a')).toBe('a')
    expect(pickStaff(rule({ sticky: false }), new Map([['a', 5]]), 'a')).toBe('b')
    // Someone no longer ticked (or away) does not keep the customer.
    expect(pickStaff(rule({ away: ['a'] }), new Map(), 'a')).toBe('b')
    expect(pickStaff(rule({ staff: ['b'] }), new Map(), 'a')).toBe('b')
    expect(pickStaff(rule({ staff: [] }), new Map(), null)).toBeNull()
    expect(pickStaff(rule({ away: ['a', 'b', 'c'] }), new Map(), null)).toBeNull()
  })

  it('works out rates only when there is something to count', () => {
    expect(rate(0, 0)).toBeNull()
    expect(rate(3, 4)).toBe(75)
  })
})
