import type { GeoAddress, GeocoderPort } from '@/modules/orders'

type Fetch = (url: string, init: RequestInit) => Promise<Pick<Response, 'ok' | 'json'>>

/**
 * C5: OpenStreetMap's free reverse geocoder (no key). Its policy asks for an identifying
 * User-Agent and light use — one call per "Use my location" tap.
 */
export const createNominatim = (fetcher: Fetch): GeocoderPort => ({
  async reverse(lat, lng) {
    // Numbers only reach the URL (the coordinates come from the browser).
    const at = `lat=${Number(lat).toFixed(6)}&lon=${Number(lng).toFixed(6)}`
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=en&${at}`
    try {
      const r = await fetcher(url, {
        headers: { 'User-Agent': 'RootLogicCommerce/1.0 (shop checkout)' },
        signal: AbortSignal.timeout(8000),
      })
      if (!r.ok) return {}
      const body = (await r.json()) as { address?: GeoAddress }
      return body.address ?? {}
    } catch {
      // Offline or slow: the shopper simply types the address.
      return {}
    }
  },
})

/** GEOCODE_TRANSPORT=log (dev/e2e): every spot is the same Dhanmondi street. */
export const createScriptedGeocoder = (): GeocoderPort => ({
  async reverse() {
    return {
      house_number: '12',
      road: 'Road 5',
      neighbourhood: 'Jigatola',
      city_district: 'Dhanmondi',
      city: 'Dhaka',
      state_district: 'Dhaka District',
    }
  },
})
