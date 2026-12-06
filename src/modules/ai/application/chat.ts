import { z } from 'zod'
import { DomainError, isDomainError } from '@/modules/shared'
import {
  chatCart,
  chatHistory,
  chatRules,
  recentTurns,
  type ChatAction,
  type ChatCartLine,
  type ChatProduct,
  type OrderDraft,
  type OrderPreview,
  type ChatTurn,
  type ShopFacts,
} from '../domain/chat'
import type { TokenUse } from '../domain/usage'
import type { AiUsage } from './usage'

/** A tool the model may call; `run` gets input already checked against `input`. */
export type ChatTool = {
  name: string
  description: string
  input: z.ZodObject
  run(input: Record<string, unknown>): Promise<string>
}

export type ChatModelPort = {
  /** One shopper turn: tool calls as needed, reply text streamed through `onText`. */
  converse(req: {
    rules: string
    knowledge: string
    turns: ChatTurn[]
    tools: ChatTool[]
    onText(delta: string): void
  }): Promise<{ model: string; usage: TokenUse; refused: boolean }>
}

export type ShopLookups = {
  facts(storeId: string): Promise<ShopFacts>
  knowledge(storeId: string): Promise<string>
  /** Active products matching the words, best first. */
  /** Active products matching the words, best first; `priceText` is what the model quotes. */
  search(
    storeId: string,
    query: string,
  ): Promise<(ChatProduct & { priceText: string; stock: number })[]>
  product(
    storeId: string,
    slug: string,
  ): Promise<
    | (ChatProduct & { priceText: string; stock: number; description: string; options: string[] })
    | null
  >
  delivery(
    storeId: string,
  ): Promise<{ zones: { id: string; label: string; charge: string }[]; freeAbove: string | null }>
  /** I2: checkout's own quote for these details and cart; throws its DomainErrors. */
  quote(storeId: string, draft: OrderDraft, cart: ChatCartLine[]): Promise<OrderPreview>
  track(
    storeId: string,
    orderNo: number,
    phone: string,
  ): Promise<{ status: string; total: string } | null>
}

const MAX_SHOWN = 3

/** I1: the shop chat — the store id comes from the server, never from the model. */
export const createShopChat = ({
  model,
  usage,
  shop,
}: {
  model: ChatModelPort
  usage: AiUsage
  shop: ShopLookups
}) => ({
  async reply(
    storeId: string,
    history: unknown,
    onText: (delta: string) => void,
    cartInput: unknown = [],
  ) {
    const parsed = chatHistory.safeParse(history)
    const cart = chatCart.safeParse(cartInput)
    if (!parsed.success || !cart.success) throw new DomainError('ai.bad_chat')
    const period = await usage.reserve(storeId, 'chat')
    const actions: ChatAction[] = []
    const json = (v: unknown) => JSON.stringify(v)
    const tools: ChatTool[] = [
      {
        name: 'search_products',
        description:
          'Find products in this shop by words (name, category, brand). Returns up to 5.',
        input: z.object({ query: z.string().min(1).max(100) }),
        async run(i) {
          const found = (await shop.search(storeId, String(i.query))).slice(0, 5)
          if (found.length)
            actions.push({
              type: 'products',
              items: found.slice(0, MAX_SHOWN).map(({ stock: _s, ...p }) => p),
            })
          return json(found.map(({ id: _id, price: _p, ...p }) => p))
        },
      },
      {
        name: 'get_product',
        description: 'Details of one product by its slug: price, stock, description, options.',
        input: z.object({ slug: z.string().min(1).max(80) }),
        async run(i) {
          const p = await shop.product(storeId, String(i.slug))
          if (!p) return json({ error: 'not found' })
          const { id: _id, price: _p, ...rest } = p
          return json(rest)
        },
      },
      {
        name: 'get_delivery_info',
        description:
          'Delivery zones with their charges, and the order total above which delivery is free.',
        input: z.object({}),
        run: async () => json(await shop.delivery(storeId)),
      },
      {
        name: 'track_order',
        description: 'Status of an order; needs the order number and the phone it was placed with.',
        input: z.object({
          order_no: z.number().int().positive(),
          phone: z.string().min(6).max(20),
        }),
        async run(i) {
          const o = await shop.track(storeId, Number(i.order_no), String(i.phone))
          return json(o ?? { error: 'no order with that number and phone' })
        },
      },
      {
        name: 'add_to_cart',
        description:
          'Put a product in the shopper’s cart, only when they ask. Products with sizes/colours must be picked on their page.',
        input: z.object({ slug: z.string().min(1).max(80), qty: z.number().int().min(1).max(10) }),
        async run(i) {
          const p = await shop.product(storeId, String(i.slug))
          if (!p) return json({ error: 'not found' })
          if (!p.plain)
            return json({ error: 'pick the size/colour on the product page', page: `/p/${p.slug}` })
          if (p.stock < Number(i.qty)) return json({ error: 'not enough stock', stock: p.stock })
          const { id, slug, name, price, priceText, plain } = p
          // The cart takes the product as the shop sells it, never a price from the model.
          actions.push({
            type: 'cart',
            item: { id, slug, name, price, priceText, plain },
            qty: Number(i.qty),
          })
          return json({ added: true })
        },
      },
      {
        name: 'prepare_order',
        description:
          'Show the shopper an order summary for the cart with the details they gave, and a Confirm button. It never places the order.',
        input: z.object({
          name: z.string().min(2).max(100),
          phone: z.string().min(6).max(20),
          address: z.string().min(5).max(300),
          area: z.string().min(2).max(80),
          district: z.string().min(2).max(80),
          zone_id: z.string().min(1).max(60),
        }),
        async run(i) {
          if (cart.data.length === 0) return json({ error: 'the cart is empty' })
          const draft: OrderDraft = {
            name: String(i.name),
            phone: String(i.phone),
            address: String(i.address),
            area: String(i.area),
            district: String(i.district),
            zoneId: String(i.zone_id),
          }
          try {
            const preview = await shop.quote(storeId, draft, cart.data)
            actions.push({ type: 'order', draft, preview })
            return json({ shown: true, ...preview })
          } catch (e) {
            // The model asks again for whatever checkout refused (phone, zone, stock…).
            if (isDomainError(e)) return json({ error: e.code, ...e.params })
            throw e
          }
        },
      },
      {
        name: 'start_order',
        description:
          'Take the shopper to checkout to finish their order. The shopper confirms there; this never places an order.',
        input: z.object({}),
        async run() {
          actions.push({ type: 'checkout' })
          return json({ ok: true })
        },
      },
    ]
    const [facts, knowledge] = await Promise.all([shop.facts(storeId), shop.knowledge(storeId)])
    let result: Awaited<ReturnType<ChatModelPort['converse']>>
    try {
      result = await model.converse({
        rules: chatRules(facts),
        knowledge,
        turns: recentTurns(parsed.data),
        tools,
        onText,
      })
    } catch (e) {
      // A provider failure costs the shop nothing.
      await usage.refund(storeId, 'chat', period)
      throw e
    }
    await usage.record(storeId, 'chat', period, result.model, result.usage)
    return { refused: result.refused, actions: result.refused ? [] : actions }
  },
})

export type ShopChat = ReturnType<typeof createShopChat>
