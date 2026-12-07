import { describe, expect, it } from 'vitest'
import { countdownText } from '../client'

const labels = { left: 'Ends in', ended: 'Ended' }

describe('offer countdown (H5)', () => {
  it('shows hours, minutes and seconds, then the ended text', () => {
    expect(countdownText(((26 * 60 + 3) * 60 + 9) * 1000 + 500, labels)).toBe('Ends in 26:03:09')
    expect(countdownText(0, labels)).toBe('Ended')
    expect(countdownText(-1, labels)).toBe('Ended')
  })

  it('counts whole days once two or more are left', () => {
    expect(countdownText(((47 * 60 + 59) * 60 + 59) * 1000, labels)).toBe('Ends in 47:59:59')
    expect(countdownText(((48 * 60 + 1) * 60 + 2) * 1000, labels)).toBe('Ends in 2d 00:01:02')
    expect(countdownText((((44 * 24 + 23) * 60 + 58) * 60 + 59) * 1000, labels)).toBe(
      'Ends in 44d 23:58:59',
    )
  })
})
