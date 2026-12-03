'use client'

import { useEffect } from 'react'

/** J6: installs the service worker once the page is idle (with the PWA module on). */
export const RegisterSw = () => {
  useEffect(() => {
    void navigator.serviceWorker?.register('/sw.js')
  }, [])
  return null
}
