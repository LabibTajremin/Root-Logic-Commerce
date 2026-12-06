import {
  metaPurchase,
  normalizeForHash,
  tiktokPurchase,
  trackingPlan,
  type PurchaseFacts,
  type PurchaseTrigger,
  type Tracking,
} from '../domain/tracking'

/** One server-to-server event request (Graph API or TikTok Events API). */
export type ServerEvent = {
  platform: 'meta' | 'tiktok'
  url: string
  headers: Record<string, string>
  body: unknown
}

/** H4: what happened to each server event, per shop. */
export type PixelLog = {
  record(
    storeId: string,
    r: { platform: 'meta' | 'tiktok'; event: string; ok: boolean; error: string | null },
  ): Promise<void>
  /** Sent and failed per day (Bangladesh) and platform, newest first. */
  report(
    storeId: string,
    since: Date,
  ): Promise<{ day: string; platform: string; event: string; sent: number; failed: number }[]>
  errors(
    storeId: string,
    limit: number,
  ): Promise<{ platform: string; event: string; error: string; at: Date }[]>
}

type Deps = {
  settings(storeId: string): Promise<{ tracking: Tracking; currency: string }>
  order(
    storeId: string,
    id: string,
  ): Promise<{
    orderNo: number
    total: number
    phone: string
    email: string | null
    items: { productId: string | null; quantity: number; unitPrice: number }[]
  } | null>
  /** Opens a sealed token from settings. */
  open(sealed: string): string
  sha256(s: string): string
  send(e: ServerEvent): Promise<void>
  log: PixelLog
  now(): Date
}

export const createTracking = ({ settings, order, open, sha256, send, log, now }: Deps) => {
  /** Sends one event and records how it went; a refusal is recorded, never thrown. */
  const fire = async (storeId: string, e: ServerEvent) => {
    const error = await send(e).then(
      () => null,
      (err: unknown) => String((err as Error).message).slice(0, 300),
    )
    await log.record(storeId, { platform: e.platform, event: 'Purchase', ok: !error, error })
  }
  return {
    /** H1/H2: on the shop's chosen trigger, tell Meta / TikTok about the purchase from the server. */
    async onOrderEvent(status: PurchaseTrigger, e: { storeId: string; orderId: string }) {
      const { tracking: t, currency } = await settings(e.storeId)
      const plan = trackingPlan(t)
      const meta = plan.metaServer === status
      const tiktok = plan.tiktokServer === status
      if (!meta && !tiktok) return
      const o = await order(e.storeId, e.orderId)
      if (!o) return
      const facts: PurchaseFacts = {
        orderNo: o.orderNo,
        value: o.total,
        currency,
        items: o.items.map((i) => ({
          id: i.productId ?? 'deleted',
          quantity: i.quantity,
          price: i.unitPrice,
        })),
        phoneHash: sha256(normalizeForHash.phone(o.phone)),
        emailHash: o.email && sha256(normalizeForHash.email(o.email)),
      }
      const at = now()
      if (meta)
        for (const pixel of t.meta.pixelIds)
          await fire(e.storeId, {
            platform: 'meta',
            url: `https://graph.facebook.com/v21.0/${pixel}/events`,
            headers: {},
            body: {
              data: [metaPurchase(facts, at)],
              access_token: open(t.meta.capiToken),
              ...(t.meta.testCode && { test_event_code: t.meta.testCode }),
            },
          })
      if (tiktok)
        await fire(e.storeId, {
          platform: 'tiktok',
          url: 'https://business-api.tiktok.com/open_api/v1.3/event/track/',
          headers: { 'Access-Token': open(t.tiktok.token) },
          body: {
            event_source: 'web',
            event_source_id: t.tiktok.pixelId,
            data: [tiktokPurchase(facts, at)],
          },
        })
    },
    /** H4: the last 30 days of server events and the latest refusals. */
    async report(storeId: string) {
      const since = new Date(now().getTime() - 30 * 86_400_000)
      const [days, errors] = await Promise.all([
        log.report(storeId, since),
        log.errors(storeId, 10),
      ])
      return { days, errors }
    },
  }
}
export type TrackingService = ReturnType<typeof createTracking>
