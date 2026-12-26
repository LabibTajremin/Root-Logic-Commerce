import { describe, expect, it } from 'vitest'
import { orderIdOf, parseOrderId } from './order-id'

describe('order ID', () => {
  it('reads back what it prints, however it is typed', () => {
    const o = { orderNo: 1060, trackCode: '7F3A9C21' }
    expect(orderIdOf(o)).toBe('1060-7F3A9C21')
    for (const typed of ['1060-7F3A9C21', ' #1060-7f3a9c21 ', '1060 – 7f3a9c21', '১০৬০-7F৩A9C21'])
      expect(parseOrderId(typed)).toEqual({ orderNo: 1060, code: '7F3A9C21' })
  })
  it('takes a bare number as a number only, and nothing else', () => {
    expect(parseOrderId('#1060')).toEqual({ orderNo: 1060, code: null })
    for (const typed of ['', 'attar', '1060-7F3A', '1060-7F3A9C21X', '01712345678', '10607F3A9C21'])
      expect(parseOrderId(typed)).toBeNull()
  })
})
