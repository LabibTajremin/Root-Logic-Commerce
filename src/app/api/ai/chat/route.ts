import { actionError } from '@/app/(storefront)/action-error'
import { translate } from '@/i18n'
import { runtime } from '@/server/runtime'
import { currentIp, currentLocale, currentSettings, currentStore } from '@/server/request'

/**
 * I1: one shopper turn, streamed as JSON lines — `{t:"text",d}` pieces, then
 * `{t:"done",actions,refused}` or `{t:"error",message}`.
 */
export const POST = async (req: Request) => {
  const [store, locale, { business }, { container }, ip] = await Promise.all([
    currentStore(),
    currentLocale(),
    currentSettings(),
    runtime(),
    currentIp(),
  ])
  if (!(await container.features.isOn(store.id, 'aiChat')))
    return new Response(null, { status: 404 })
  const t = (k: string) => translate(locale, k, undefined, business.texts[locale])
  const enc = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    async start(c) {
      const send = (v: unknown) => c.enqueue(enc.encode(`${JSON.stringify(v)}\n`))
      try {
        container.limits.chat.assert(`${store.id}:${ip}`)
        const { history } = (await req.json()) as { history?: unknown }
        const r = await container.shopChat.reply(store.id, history, (d) => send({ t: 'text', d }))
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
