import type { ChatModelPort, ChatTool } from '@/modules/ai'

const call = async (tools: ChatTool[], name: string, input: Record<string, unknown>) =>
  JSON.parse(await tools.find((t) => t.name === name)!.run(input)) as unknown

/**
 * AI_TRANSPORT=log (dev/e2e): a scripted stand-in for the model. It picks tools by plain
 * keywords so flows can be tested without calling — or paying — the provider.
 */
export const createScriptedChat = (): ChatModelPort => ({
  async converse({ turns, tools, onText, knowledge }) {
    const text = turns.at(-1)!.text.toLowerCase()
    const say = (s: string) => {
      // Streamed in two pieces, like the real thing.
      onText(s.slice(0, 8))
      onText(s.slice(8))
    }
    const usage = { input: 1200, output: 80, cacheRead: turns.length > 1 ? 1000 : 0, cacheWrite: 0 }
    const done = { model: 'scripted', usage, refused: false }
    if (text.includes('refuse')) return { ...done, refused: true }
    if (text.includes('deliver')) {
      const d = (await call(tools, 'get_delivery_info', {})) as {
        zones: { label: string; charge: string }[]
      }
      say(`Delivery: ${d.zones.map((z) => `${z.label} ${z.charge}`).join(', ')}.`)
      return done
    }
    const track = /#(\d+).*?(01\d{9})/.exec(text)
    if (track) {
      const o = (await call(tools, 'track_order', {
        order_no: Number(track[1]),
        phone: track[2],
      })) as {
        status?: string
      }
      say(o.status ? `Your order is ${o.status}.` : 'I could not find that order.')
      return done
    }
    // "order name=…; phone=…; address=…; area=…; district=…; zone=…" (I2)
    if (text.startsWith('order ')) {
      const f = Object.fromEntries(
        turns
          .at(-1)!
          .text.slice(6)
          .split(';')
          .map((kv) => kv.split('=').map((x) => x.trim())),
      ) as Record<string, string>
      const r = (await call(tools, 'prepare_order', { ...f, zone_id: f.zone })) as {
        total?: string
        error?: string
      }
      say(
        r.total ? `Here is your order: ${r.total}. Tap Confirm to place it.` : `Sorry: ${r.error}.`,
      )
      return done
    }
    if (text.includes('checkout')) {
      await call(tools, 'start_order', {})
      say('Taking you to checkout — please check and confirm your order there.')
      return done
    }
    if (text.includes('return') && knowledge) {
      say(`From the shop: ${/<document[^>]*>\n([^\n]*)/.exec(knowledge)![1]}`)
      return done
    }
    const add = /^add (.+)$/.exec(text)
    const words = (add?.[1] ?? text).replace(/[?.!]/g, '')
    const found = (await call(tools, 'search_products', { query: words })) as {
      slug: string
      name: string
    }[]
    if (found.length === 0) {
      say('Sorry, I could not find that in this shop.')
      return done
    }
    if (add) {
      const r = (await call(tools, 'add_to_cart', { slug: found[0]!.slug, qty: 1 })) as {
        added?: boolean
      }
      say(
        r.added
          ? `Added ${found[0]!.name} to your cart.`
          : `Please choose a size for ${found[0]!.name}.`,
      )
      return done
    }
    say(`I found ${found.map((p) => p.name).join(', ')}.`)
    return done
  },
})
