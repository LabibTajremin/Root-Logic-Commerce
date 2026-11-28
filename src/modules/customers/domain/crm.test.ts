import { describe, expect, it } from 'vitest'
import { dayOrDash, parseTags, percentOrDash, returnRate } from './crm'

describe('CRM rules (F7)', () => {
  it('cleans tags and shows numbers or a dash', () => {
    expect(parseTags(' VIP, wholesale,vip, ')).toEqual(['vip', 'wholesale'])
    expect(returnRate(0, 0)).toBeNull()
    expect(returnRate(3, 1)).toBe(25)
    expect(percentOrDash(null)).toBe('—')
    expect(percentOrDash(25)).toBe('25%')
    expect(dayOrDash(null)).toBe('—')
    expect(dayOrDash(new Date('2026-11-28T10:00:00Z'))).toBe('2026-11-28')
  })
})
