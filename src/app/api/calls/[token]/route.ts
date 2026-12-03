import { runtime } from '@/server/runtime'

/** F10: the call provider's answer — `{ "digit": "1" }` (JSON or form), once per call. */
export const POST = async (req: Request, { params }: { params: Promise<{ token: string }> }) => {
  const [{ container }, { token }] = await Promise.all([runtime(), params])
  const type = req.headers.get('content-type') ?? ''
  const body = type.includes('json')
    ? ((await req.json().catch(() => ({}))) as { digit?: unknown })
    : Object.fromEntries(new URLSearchParams(await req.text()))
  const status = await container.autoCall.result(token, String(body.digit ?? '')).catch(() => null)
  return status ? Response.json({ status }) : new Response(null, { status: 404 })
}
