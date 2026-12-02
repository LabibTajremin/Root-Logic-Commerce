import { describe, expect, it } from 'vitest'
import { drawerDiff } from './pos'

describe('drawerDiff', () => {
  it('splits counted minus expected into a sign and an amount', () => {
    expect(drawerDiff(-1000)).toEqual({ sign: '−', amount: 1000 })
    expect(drawerDiff(0)).toEqual({ sign: '+', amount: 0 })
    expect(drawerDiff(250)).toEqual({ sign: '+', amount: 250 })
  })
})
