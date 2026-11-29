import { origin } from '@/app/(storefront)/origin'
import { shopper } from '@/app/(storefront)/shopper'

type Ctx = { params: Promise<{ provider: string; ref: string }> }

/**
 * C11: where a gateway sends the shopper back (GET, or a form POST from SSLCommerz) and its
 * server notice (`?ipn=1`). The payment is checked with the gateway itself before it counts.
 */
const handle = async (req: Request, { params }: Ctx) => {
  const [{ payments, store }, { provider, ref }, base] = await Promise.all([
    shopper(),
    params,
    origin(),
  ])
  const query = Object.fromEntries(new URL(req.url).searchParams)
  if (req.method === 'POST')
    Object.assign(query, Object.fromEntries(new URLSearchParams(await req.text())))
  const r = await payments.confirm(store.id, provider, ref, query).catch(() => null)
  if (query.ipn) return Response.json({ ok: r?.ok === true })
  return Response.redirect(`${base}${r ? `/order/${r.orderNo}?paid=${r.ok ? 1 : 0}` : '/'}`, 303)
}

export const GET = handle
export const POST = handle
