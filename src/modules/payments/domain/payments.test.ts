import { describe, expect, it } from 'vitest'
import {
  dueOnline,
  fromTaka,
  paymentChip,
  paymentSettingsSchema,
  payOptions,
  taka,
} from './payments'

const s = (o: object) => paymentSettingsSchema.parse({ provider: 'bkash', ...o })
const order = { total: 50000, deliveryCharge: 6000 }

describe('payments domain', () => {
  it('works out what is due online', () => {
    expect(dueOnline(paymentSettingsSchema.parse({}), order, true)).toBe(0)
    expect(dueOnline(s({ mode: 'choice' }), order, false)).toBe(0)
    expect(dueOnline(s({ mode: 'choice' }), order, true)).toBe(50000)
    expect(dueOnline(s({ mode: 'full' }), order, false)).toBe(50000)
    expect(dueOnline(s({ mode: 'advance' }), order, false)).toBe(6000)
    expect(
      dueOnline(s({ mode: 'advance', advance: 'fixed', fixedAmount: 90000 }), order, false),
    ).toBe(50000)
    expect(dueOnline(s({ mode: 'advance' }), order, true)).toBe(50000)
  })
  it('chips, taka and the checkout choices', () => {
    expect([paymentChip(100, 100), paymentChip(100, 40), paymentChip(100, 0)]).toEqual([
      'paid',
      'due',
      'unpaid',
    ])
    expect(taka(12050)).toBe('120.50')
    expect(fromTaka('120.50')).toBe(12050)
    expect(fromTaka('x')).toBeNaN()
    expect(payOptions('full')).toEqual([{ value: 'online', key: 'payFull' }])
    expect(payOptions('choice').map((o) => o.value)).toEqual(['cod', 'online'])
    expect(payOptions('advance').map((o) => o.key)).toEqual(['payAdvance', 'payAll'])
  })
})
