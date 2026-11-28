import { describe, expect, it } from 'vitest'
import { monthlyOccurrences } from './expenses'

describe('monthly expenses (G1)', () => {
  it('counts each month it falls due inside the range, month ends included', () => {
    expect(monthlyOccurrences('2026-09-05', '2026-11-01', '2026-11-30')).toBe(1)
    expect(monthlyOccurrences('2026-09-05', '2026-09-01', '2026-11-30')).toBe(3)
    expect(monthlyOccurrences('2026-09-05', '2026-11-06', '2026-11-30')).toBe(0)
    expect(monthlyOccurrences('2026-12-05', '2026-11-01', '2026-11-30')).toBe(0)
    // The 31st falls on the last day of shorter months.
    expect(monthlyOccurrences('2026-01-31', '2026-02-28', '2026-02-28')).toBe(1)
    expect(monthlyOccurrences('2026-01-31', '2026-01-01', '2026-12-31')).toBe(12)
  })
})
