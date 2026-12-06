import { describe, expect, it } from 'vitest'
import { bdRange, dailySummarySchema, summaryText, toCsv } from './reports'

describe('report rules (G3)', () => {
  it('reads ranges in Bangladesh time, both days included', () => {
    expect(bdRange('2026-11-01', '2026-11-30')).toEqual({
      start: new Date('2026-10-31T18:00:00Z'),
      end: new Date('2026-11-30T18:00:00Z'),
    })
  })

  it('writes CSV that spreadsheets read back', () => {
    expect(
      toCsv(
        ['name', 'value'],
        [
          ['Tea, green', 10],
          ['Say "hi"', 2],
          ['two\nlines', 3],
        ],
      ),
    ).toBe('name,value\r\n"Tea, green",10\r\n"Say ""hi""",2\r\n"two\nlines",3')
  })

  it('has a quiet default and a plain summary', () => {
    expect(dailySummarySchema.parse(undefined)).toEqual({
      on: false,
      time: '21:00',
      channel: 'email',
      to: '',
    })
    expect(() => dailySummarySchema.parse({ time: '25:00' })).toThrow()
    expect(
      summaryText('Tea House', '2026-11-28', {
        placed: 5,
        delivered: 2,
        value: '৳900',
        pending: 3,
        lowStock: 1,
      }),
    ).toBe(
      'Tea House — 2026-11-28\nNew orders: 5\nDelivered: 2 (৳900)\nWaiting to confirm: 3\nLow on stock: 1 products',
    )
  })
})
