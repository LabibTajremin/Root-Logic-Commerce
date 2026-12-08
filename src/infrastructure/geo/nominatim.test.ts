import { describe, expect, it } from 'vitest'
import { createNominatim, createScriptedGeocoder } from './nominatim'

describe('reverse geocoder (C5)', () => {
  it('asks OpenStreetMap with a User-Agent and returns the address', async () => {
    const calls: { url: string; init: RequestInit }[] = []
    const geo = createNominatim(async (url, init) => {
      calls.push({ url, init })
      return { ok: true, json: async () => ({ address: { city: 'Dhaka' } }) }
    })
    expect(await geo.reverse(23.75, 90.37)).toEqual({ city: 'Dhaka' })
    expect(calls[0]!.url).toContain('lat=23.750000&lon=90.370000')
    expect(calls[0]!.init.headers).toMatchObject({ 'User-Agent': expect.stringContaining('Root') })
  })

  it('gives {} for an error or an empty answer', async () => {
    expect(
      await createNominatim(async () => ({ ok: false, json: async () => ({}) })).reverse(0, 0),
    ).toEqual({})
    expect(
      await createNominatim(async () => ({ ok: true, json: async () => ({}) })).reverse(0, 0),
    ).toEqual({})
    expect(
      await createNominatim(async () => {
        throw new Error('timeout')
      }).reverse(0, 0),
    ).toEqual({})
  })

  it('scripted stand-in answers with a fixed Dhaka street', async () => {
    expect(await createScriptedGeocoder().reverse(0, 0)).toMatchObject({ city: 'Dhaka' })
  })
})
