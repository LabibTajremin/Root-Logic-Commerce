import { assetLinks } from '@/modules/pwa'
import { shopper } from '../../shopper'

/** J6: Digital Asset Links for the shop's Android app (TWA). */
export const GET = async () => {
  const { business, on } = await shopper()
  const links = on('pwa') ? assetLinks(business.pwa) : null
  return links ? Response.json(links) : new Response(null, { status: 404 })
}
