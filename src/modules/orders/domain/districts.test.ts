import { describe, expect, it } from 'vitest'
import { bdDistricts, detectDistrict, searchDistricts, zoneOf } from './districts'

const rule = { districtZones: { Dhaka: 'in' }, otherZone: 'out' }

describe('districts', () => {
  it('lists all 64 districts once', () => {
    expect(bdDistricts.length).toBe(64)
    expect(new Set(bdDistricts.map((d) => d.en)).size).toBe(64)
  })

  it('finds the district in Latin, older spellings and Bangla; the last one wins', () => {
    expect(detectDistrict('House 1, Mirpur, DHAKA')).toBe('Dhaka')
    expect(detectDistrict('Agrabad, Chittagong')).toBe('Chattogram')
    expect(detectDistrict("near Cox's Bazar beach")).toBe("Cox's Bazar")
    expect(detectDistrict('বাসা ৫, সিলেট')).toBe('Sylhet')
    expect(detectDistrict('Feni road, Dhaka')).toBe('Dhaka')
    expect(detectDistrict('Fenix tower')).toBeNull()
    expect(detectDistrict('')).toBeNull()
  })

  it('maps the district to a zone the shop has', () => {
    expect(zoneOf('Dhaka', rule, ['in', 'out'])).toBe('in')
    expect(zoneOf('ঢাকা', rule, ['in', 'out'])).toBe('in')
    expect(zoneOf('Khulna', rule, ['in', 'out'])).toBe('out')
    expect(zoneOf('Somewhere', rule, ['in', 'out'])).toBe('out')
    // A zone the shop no longer has: the last one it does have.
    expect(zoneOf('Dhaka', { ...rule, districtZones: { Dhaka: 'gone' } }, ['in', 'out'])).toBe(
      'out',
    )
    expect(zoneOf('Khulna', { ...rule, otherZone: '' }, ['in', 'out'])).toBe('out')
  })
  it('narrows the list by English, Bangla or an old spelling', () => {
    expect(searchDistricts('')).toHaveLength(64)
    expect(searchDistricts(' dha')[0]!.en).toBe('Dhaka')
    expect(searchDistricts('খুল').map((d) => d.en)).toEqual(['Khulna'])
    expect(searchDistricts('comilla').map((d) => d.en)).toEqual(['Cumilla'])
    // Names starting with it come before names that only contain it.
    const pur = searchDistricts('p').map((d) => d.en)
    expect(pur[0]!.startsWith('P')).toBe(true)
    expect(pur).toContain('Rangpur')
    expect(searchDistricts('zzz')).toEqual([])
  })
})
