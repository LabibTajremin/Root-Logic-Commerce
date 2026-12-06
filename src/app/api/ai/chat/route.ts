import { actionError } from '@/app/(storefront)/action-error'
import { shopper } from '@/app/(storefront)/shopper'
import { currentIp } from '@/server/request'

/**
 * I1: one shopper turn, streamed as JSON lines — `{t:"text",d}` pieces, then
 * `{t:"done",actions,refused}` or `{t:"error",message}`.
 */
export const POST = async (req: Request) => {
  const [{ on, shopChat, limits, store, t }, ip] = await Promise.all([shopper(), currentIp()])
  if (!on('aiChat')) return new Response(null, { status: 404 })
  const enc = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    async start(c) {
      const send = (v: unknown) => c.enqueue(enc.encode(`${JSON.stringify(v)}\n`))
      try {
        limits.chat.assert(`${store.id}:${ip}`)
        const { history, cart } = (await req.json()) as { history?: unknown; cart?: unknown }
        const r = await shopChat.reply(store.id, history, (d) => send({ t: 'text', d }), cart)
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
