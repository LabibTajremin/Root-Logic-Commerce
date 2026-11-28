import { createHash } from 'node:crypto'
import { headers } from 'next/headers'
import { actionError } from '@/app/(storefront)/action-error'
import { shopper } from '@/app/(storefront)/shopper'
import { currentIp } from '@/server/request'

/** I3: one try-on picture, as a data URL the shopper's browser shows (nothing is kept). */
export const POST = async (req: Request) => {
  const [{ on, tryOn, limits, store, t }, ip, h] = await Promise.all([
    shopper(),
    currentIp(),
    headers(),
  ])
  if (!on('aiImage')) return new Response(null, { status: 404 })
  try {
    limits.track.assert(`${store.id}:${ip}:try-on`)
    const form = await req.formData()
    const file = form.get('photo')
    // A visitor = this shop + network address + browser, hashed (no fingerprinting beyond that).
    const visitor = createHash('sha256')
      .update(`${store.id}|${ip}|${h.get('user-agent')}`)
      .digest('hex')
    const pic = await tryOn.preview(store.id, visitor, {
      productId: String(form.get('productId')),
      photo: file instanceof File ? Buffer.from(await file.arrayBuffer()) : null,
      consent: form.get('consent') === 'on',
    })
    return Response.json({ image: `data:${pic.type};base64,${pic.data.toString('base64')}` })
  } catch (e) {
    return Response.json(actionError(t, e, 'try-on'))
  }
}
