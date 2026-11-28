import type { ChatModelPort, ChatTool } from '@/modules/ai'

type Tools = ChatTool[]

const call = async (tools: Tools, name: string, input: Record<string, unknown>) => {
  const tool = tools.find((t) => t.name === name)
  return tool ? (JSON.parse(await tool.run(input)) as Record<string, unknown>) : null
}

const READS: [string, string, Record<string, unknown>, string][] = [
  ['sales', 'sales_summary', { range: 'today' }, "Here are today's sales."],
  ['low stock', 'stock_alerts', {}, 'These need restocking.'],
  ['pending orders', 'find_orders', { status: 'PENDING' }, 'Your pending orders.'],
]

/** The proposal (or the latest orders) a request asks for. */
const proposeFor = (tools: Tools, text: string) => {
  const stock = /stock ([+-]\d+) (\S+)/.exec(text)
  const price = /price (\S+) (\d+)/.exec(text)
  if (text.startsWith('confirm')) {
    const nos = [...text.matchAll(/#(\d+)/g)].map((m) => Number(m[1]))
    return call(tools, 'propose_order_status', { order_nos: nos, status: 'CONFIRMED', note: '' })
  }
  if (stock)
    return call(tools, 'propose_stock_change', {
      slug: stock[2],
      delta: Number(stock[1]),
      note: 'Restock',
    })
  if (price) return call(tools, 'propose_price', { slug: price[1], price: Number(price[2]) })
  return call(tools, 'find_orders', { status: null })
}

const replyTo = (r: Record<string, unknown> | null) => {
  if (r === null) return 'You are not allowed to change that.'
  if (r.error) return `Sorry: ${String(r.error)}.`
  return r.proposed ? 'Please check and confirm below.' : 'Your latest orders.'
}

/**
 * AI_TRANSPORT=log (dev/e2e): a scripted stand-in for "Do it with AI" that picks tools by
 * keywords: "sales", "low stock", "pending orders", "confirm #1001 #1002",
 * "stock +5 <slug>", "price <slug> 450".
 */
const converse: ChatModelPort['converse'] = async ({ turns, tools, onText }) => {
  const text = turns.at(-1)!.text.toLowerCase()
  const usage = { input: 2000, output: 120, cacheRead: 0, cacheWrite: 0 }
  if (text.includes('refuse')) return { model: 'scripted', usage, refused: true }
  // Stands in for the provider being down (an error that is not the owner's to fix).
  if (text.includes('provider down')) throw new Error('scripted provider down')
  const read = READS.find(([word]) => text.includes(word))
  if (read) {
    await call(tools, read[1], read[2])
    onText(read[3])
  } else onText(replyTo(await proposeFor(tools, text)))
  return { model: 'scripted', usage, refused: false }
}

export const createScriptedAssistant = (): ChatModelPort => ({ converse })
