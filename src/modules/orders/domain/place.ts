import { detectDistrict } from './districts'

/** C5: the parts of a reverse-geocoded spot (OpenStreetMap address keys) the checkout uses. */
export type GeoAddress = Partial<
  Record<
    | 'house_number'
    | 'road'
    | 'neighbourhood'
    | 'suburb'
    | 'quarter'
    | 'city_district'
    | 'town'
    | 'village'
    | 'city'
    | 'county'
    | 'state_district'
    | 'state',
    string
  >
>

/** C5: a shared location → the checkout's district, area (thana) and street address. */
export const placeFromGeo = (a: GeoAddress) => {
  const first = (...keys: (keyof GeoAddress)[]) => keys.map((k) => a[k]).find(Boolean) ?? ''
  const street = [a.house_number, a.road].filter(Boolean).join(' ')
  const local = first('neighbourhood', 'suburb', 'quarter')
  const area = first('city_district', 'suburb', 'town', 'village', 'county')
  return {
    district:
      detectDistrict([a.state_district, a.county, a.city, a.state].filter(Boolean).join(' ')) ?? '',
    area,
    // "House 12 Road 5, Jigatola" — the neighbourhood only when it isn't the area itself.
    address: [street, local !== area ? local : ''].filter(Boolean).join(', '),
  }
}

/** C5: coordinates → the address there ({} when nothing is known). */
export type GeocoderPort = { reverse(lat: number, lng: number): Promise<GeoAddress> }
