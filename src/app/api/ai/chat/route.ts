import { storefront } from '@/app/(storefront)/storefront'
import { actionError } from '@/app/(storefront)/action-error'
import { currentIp } from '@/server/request'

/**
 * I1: one shopper turn, streamed as JSON lines — `{t:"text",d}` pieces, then
 * `{t:"done",actions,refused}` or `{t:"error",message}`.
 */
export const POST = async (req: Request) => {
  const [{ on, shopChat, limits, store, t }, ip] = await Promise.all([storefront(), currentIp()])
  if (!on('aiChat')) return new Response(null, { status: 404 })
  const body = (await req.json().catch(() => null)) as { history?: unknown } | null
  const enc = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    async start(c) {
      const send = (v: unknown) => c.enqueue(enc.encode(`${JSON.stringify(v)}\n`))
      try {
        limits.chat.assert(`${store.id}:${ip}`)
        const r = await shopChat.reply(store.id, body?.history, (d) => send({ t: 'text', d }))
        send({ t: 'done', ...r })
      } catch (e) {
        send({ t: 'error', message: actionError(t, e, 'ai-chat').error })
      }
      c.close()
    },
  })
  return new Response(stream, {
    headers: { 'content-type': 'application/x-ndjson; charset=utf-8' },
  })
}
