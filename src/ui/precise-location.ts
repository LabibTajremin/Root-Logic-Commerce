'use client'

/** Close enough to find the door (metres), and how long to keep listening for it. */
const GOOD = 20
const WAIT = 8000

/**
 * A phone's first fix is often a rough Wi-Fi/cell guess hundreds of metres off; GPS sharpens
 * it over a few seconds. Listen until a fix is within GOOD metres or WAIT runs out, then keep
 * the sharpest one seen.
 */
export const preciseLocation = () =>
  new Promise<GeolocationCoordinates>((resolve, reject) => {
    const fixes: GeolocationCoordinates[] = []
    const done = () => {
      navigator.geolocation.clearWatch(watch)
      clearTimeout(timer)
      const sharpest = Math.min(...fixes.map((f) => f.accuracy))
      const best = fixes.find((f) => f.accuracy === sharpest)
      if (best) resolve(best)
      else reject(new Error('no location'))
    }
    const watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        fixes.push(coords)
        if (coords.accuracy <= GOOD) done()
      },
      done,
      { enableHighAccuracy: true, maximumAge: 0, timeout: WAIT },
    )
    const timer = setTimeout(done, WAIT)
  })
