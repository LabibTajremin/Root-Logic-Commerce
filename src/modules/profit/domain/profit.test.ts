import { describe, expect, it } from 'vitest'
import { calculateProfit, verdictOf } from './profit'

describe('profit calculator (G2)', () => {
  it('works out orders, money in and out and the verdict from the owner’s numbers', () => {
    const r = calculateProfit({
      name: 'Kurta',
      cost: 30000,
      price: 100000,
      marketingPerOrder: 10000,
      fixedPerUnit: 2000,
      returnLoss: 12000,
      targetDelivered: 100,
      cancelPct: 20,
      returnPct: 10,
    })
    // 100 ÷ (0.8 × 0.9) → 139 orders; 111 confirmed; 11 come back.
    expect(r).toMatchObject({ orders: 139, confirmed: 111, returned: 11, revenue: 10_000_000 })
    expect(r.expenses).toEqual({
      goods: 3_000_000,
      marketing: 1_390_000,
      fixed: 200_000,
      returns: 132_000,
    })
    expect(r).toMatchObject({
      spent: 4_722_000,
      net: 5_278_000,
      margin: 52.8,
      roi: 111.8,
      cpa: 13_900,
      perUnit: 52_780,
      performance: 71.9,
      verdict: 'excellent',
    })
  })

  it('names the zone by margin and copes with nothing to sell for', () => {
    expect([-1, 0, 4.9, 5, 14.9, 15, 24.9, 25].map(verdictOf)).toEqual([
      'loss',
      'thin',
      'thin',
      'ok',
      'ok',
      'good',
      'good',
      'excellent',
    ])
    const free = calculateProfit({ name: 'Sample', cost: 0, price: 0, targetDelivered: 5 })
    expect(free).toMatchObject({
      orders: 5,
      returned: 0,
      margin: 0,
      roi: 0,
      net: 0,
      verdict: 'thin',
    })
    expect(() => calculateProfit({ name: '', cost: 1, price: 1, targetDelivered: 1 })).toThrow()
  })
})
