import { describe, expect, it } from 'vitest'
import { placeFromGeo } from './place'

describe('placeFromGeo (C5)', () => {
  it('maps a Dhaka address to district, thana and street', () => {
    expect(
      placeFromGeo({
        house_number: '12',
        road: 'Road 5',
        neighbourhood: 'Jigatola',
        city_district: 'Dhanmondi',
        city: 'Dhaka',
        state_district: 'Dhaka District',
        state: 'Dhaka Division',
      }),
    ).toEqual({ district: 'Dhaka', area: 'Dhanmondi', address: '12 Road 5, Jigatola' })
  })

  it('works with what a village gives and leaves unknowns empty', () => {
    expect(placeFromGeo({ village: 'Rajarhat', county: 'Kurigram' })).toEqual({
      district: 'Kurigram',
      area: 'Rajarhat',
      address: '',
    })
    expect(placeFromGeo({ suburb: 'Mirpur' })).toEqual({
      district: '',
      area: 'Mirpur',
      address: '',
    })
  })
})
