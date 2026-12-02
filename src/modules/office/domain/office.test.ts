import { describe, expect, it } from 'vitest'
import { lostTime, payslip, profileInput, requestInput, toMinutes, workdaysIn } from './office'

const p = profileInput.parse({ userId: 'u1', salary: 2_600_000 })

describe('office domain (F9)', () => {
  it('lost time: late past grace, early leave, long breaks', () => {
    expect(toMinutes('10:30')).toBe(630)
    expect(lostTime(p, { inMin: 605, outMin: 1140, breakMin: 60 })).toEqual({
      late: 0,
      early: 0,
      overBreak: 0,
      lost: 0,
    })
    expect(lostTime(p, { inMin: 630, outMin: 1120, breakMin: 75 })).toEqual({
      late: 30,
      early: 20,
      overBreak: 15,
      lost: 65,
    })
    expect(lostTime(p, { inMin: 640, outMin: null, breakMin: 0 })).toMatchObject({
      late: 40,
      early: 0,
    })
  })
  it('workdays skip Fridays; payslip deducts absence, lost time and advances', () => {
    expect(workdaysIn('2026-11')).toBe(26)
    const day = { inMin: 600, outMin: 1140, breakMin: 60 }
    const slip = payslip(p, '2026-11', [...Array(24).fill(day), { ...day, inMin: 654 }], 1, 50_000)
    // 26 workdays, 25 present + 1 leave: none absent; 54 lost minutes at 100000/540 a minute.
    expect(slip).toMatchObject({
      workdays: 26,
      present: 25,
      absent: 0,
      lateMinutes: 54,
      lostMinutes: 54,
      advances: 50_000,
    })
    expect(slip.deductions).toBe(Math.round((54 * 100_000) / 540))
    expect(slip.net).toBe(2_600_000 - slip.deductions - 50_000)
    expect(payslip(p, '2026-11', [], 0, 0)).toMatchObject({ absent: 26, net: 0 })
    expect(payslip({ ...p, shiftEnd: '10:00' }, '2026-11', [day], 0, 9_999_999).net).toBe(0)
  })
  it('requests end on or after they start', () => {
    expect(
      requestInput.safeParse({ kind: 'leave', fromDay: '2026-11-10', toDay: '2026-11-09' }).success,
    ).toBe(false)
    expect(
      requestInput.parse({
        kind: 'advance',
        fromDay: '2026-11-10',
        toDay: '2026-11-10',
        amount: 500,
      }).note,
    ).toBe('')
  })
})
