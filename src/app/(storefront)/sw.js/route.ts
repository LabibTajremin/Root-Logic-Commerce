import { serviceWorker } from '@/modules/pwa'
import { shopper } from '../shopper'

/** J6: the service worker (offline page), served from the root so it covers the whole shop. */
export const GET = async () => {
  const { on } = await shopper()
  if (!on('pwa')) return new Response(null, { status: 404 })
  return new Response(serviceWorker, {
    headers: { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-cache' },
  })
}
