'use client'

import { useEffect } from 'react'

/** H9: remembers the affiliate link a shopper came in by, for 30 days on this device. */
export const RefCapture = () => {
  useEffect(() => {
    const ref = new URLSearchParams(location.search).get('ref')
    if (ref && /^[A-Za-z0-9]{4,16}$/.test(ref))
      document.cookie = `rlc-ref=${ref}; path=/; max-age=2592000; samesite=lax`
  }, [])
  return null
}
