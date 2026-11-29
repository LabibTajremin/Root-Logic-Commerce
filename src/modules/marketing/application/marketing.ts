import { DomainError, validate } from '@/modules/shared'
import {
  campaignCost,
  campaignInput,
  fill,
  reorderRuleInput,
  segmentSchema,
  type CampaignChannel,
  type CampaignInput,
  type ReviewRequest,
  type Segment,
} from '../domain/marketing'

export type Recipient = { phone: string; name: string; email: string | null }
export type CampaignStatus = 'scheduled' | 'sent' | 'cancelled'
export type CampaignRow = {
  id: string
  name: string
  channel: CampaignChannel
  body: string
  segment: Segment
  sendAt: Date
  status: CampaignStatus
  recipients: number
  createdAt: Date
}
export type SendKind = 'reorder' | 'review'
/** A delivered order line whose reminder (H7) or review request (H8) is due. */
export type DueSend = {
  storeId: string
  ref: string
  orderNo: number
  phone: string
  name: string
  product: string
}
export type ReorderStats = {
  runningOut: number
  soon: number
  sent: number
  opened: number
  reordered: number
}

export type MarketingRepo = {
  /** Customers matching the segment, minus opt-outs; email campaigns need an email. */
  recipients(
    storeId: string,
    segment: Segment,
    channel: CampaignChannel,
    now: Date,
  ): Promise<Recipient[]>
  createCampaign(
    storeId: string,
    c: Omit<CampaignRow, 'id' | 'status' | 'recipients' | 'createdAt'>,
  ): Promise<string>
  campaigns(storeId: string): Promise<CampaignRow[]>
  /** Scheduled → cancelled; false when it is not scheduled (already sent). */
  cancel(storeId: string, id: string): Promise<boolean>
  /** Flips due scheduled campaigns to sent and returns them (a parallel run gets none). */
  claimDue(now: Date): Promise<(CampaignRow & { storeId: string })[]>
  setRecipients(id: string, n: number): Promise<void>
  optOut(storeId: string, phone: string): Promise<void>
  rules(storeId: string): Promise<{ productId: string; days: number }[]>
  setRule(storeId: string, productId: string, days: number | null): Promise<void>
  /** H7: delivered lines whose product's reminder day has come, not yet sent. */
  dueReorders(now: Date): Promise<DueSend[]>
  /** H8: this store's orders delivered `days` ago or more (at most 30 days back), not yet asked. */
  dueReviews(storeId: string, days: number, now: Date): Promise<DueSend[]>
  /** Records the send once; false when it was recorded before. */
  recordSend(
    storeId: string,
    s: { kind: SendKind; ref: string; phone: string; token: string },
  ): Promise<boolean>
  /** Marks a reminder link opened; the product's slug, or null for an unknown token. */
  open(storeId: string, token: string): Promise<string | null>
  reorderStats(storeId: string, now: Date): Promise<ReorderStats>
  storeIds(): Promise<string[]>
  /** The store's primary host (else any), for links in messages; '' when it has none. */
  host(storeId: string): Promise<string>
}

type Enqueue = (
  storeId: string,
  m: { channel: CampaignChannel; recipient: string; body: string; dedupeKey: string },
) => Promise<void>
type Shop = {
  name: string
  /** https://host of the store, for links in messages. */
  origin: string
  reviewRequests: ReviewRequest
}

/** H6 campaigns, H7 re-order reminders, H8 review requests — all queued to the outbox. */
export const createMarketing = ({
  repo,
  enqueue,
  shop,
  isOn,
  sign,
  token,
  now = () => new Date(),
}: {
  repo: MarketingRepo
  enqueue: Enqueue
  shop: (storeId: string) => Promise<Shop>
  /** A paid module is granted and switched on (J5). */
  isOn: (
    storeId: string,
    id: 'campaigns' | 'reorderReminders' | 'reviewRequests',
  ) => Promise<boolean>
  /** Signs an opt-out link so nobody can opt out someone else. */
  sign: (s: string) => string
  token: () => string
  now?: () => Date
}) => {
  const optOutToken = (storeId: string, phone: string) =>
    `${Buffer.from(phone).toString('base64url')}.${sign(`${storeId}:${phone}`)}`
  const stop = (s: Shop, storeId: string, phone: string) =>
    `${s.origin}/optout?t=${optOutToken(storeId, phone)}`
  return {
    now,
    /** H6: how many it would reach and roughly what it costs (poisha). */
    async preview(
      storeId: string,
      input: { segment: unknown; channel: CampaignChannel; body: string },
    ) {
      const list = await repo.recipients(
        storeId,
        validate(segmentSchema, input.segment),
        input.channel,
        now(),
      )
      return { count: list.length, cost: campaignCost(input.channel, input.body, list.length) }
    },
    async schedule(storeId: string, input: CampaignInput) {
      const c = validate(campaignInput, input)
      return repo.createCampaign(storeId, c)
    },
    campaigns: (storeId: string) => repo.campaigns(storeId),
    async cancel(storeId: string, id: string) {
      if (!(await repo.cancel(storeId, id))) throw new DomainError('campaign.not_scheduled')
    },
    /** The storefront /optout page; a bad signature changes nothing. */
    async optOut(storeId: string, t: string) {
      const phone = Buffer.from(t.split('.')[0]!, 'base64url').toString()
      if (t !== optOutToken(storeId, phone)) return false
      await repo.optOut(storeId, phone)
      return true
    },
    rules: (storeId: string) => repo.rules(storeId),
    async setRule(storeId: string, productId: string, days: string) {
      if (days.trim() === '') return repo.setRule(storeId, productId, null)
      const r = validate(reorderRuleInput, { productId, days })
      await repo.setRule(storeId, r.productId, r.days)
    },
    reorderStats: (storeId: string) => repo.reorderStats(storeId, now()),
    /** H7: where a reminder link goes — the product, or home for an unknown link. */
    async open(storeId: string, t: string) {
      const slug = await repo.open(storeId, t)
      return slug ? `/p/${slug}` : '/'
    },

    /** Cron: due campaigns, reminders and review requests go to the outbox. */
    async sendDue() {
      const at = now()
      let queued = 0
      for (const c of await repo.claimDue(at)) {
        // Switched off after scheduling: the campaign is spent, nothing goes out.
        if (!(await isOn(c.storeId, 'campaigns'))) continue
        const s = await shop(c.storeId)
        const list = await repo.recipients(c.storeId, c.segment, c.channel, at)
        for (const r of list) {
          const to = c.channel === 'email' ? r.email! : r.phone
          await enqueue(c.storeId, {
            channel: c.channel,
            recipient: to,
            body: `${fill(c.body, { name: r.name, store: s.name, link: s.origin })}\n${stop(s, c.storeId, r.phone)}`,
            dedupeKey: `campaign:${c.id}:${to}`,
          })
        }
        await repo.setRecipients(c.id, list.length)
        queued += list.length
      }
      for (const d of await repo.dueReorders(at)) {
        if (!(await isOn(d.storeId, 'reorderReminders'))) continue
        const t = token()
        if (
          !(await repo.recordSend(d.storeId, {
            kind: 'reorder',
            ref: d.ref,
            phone: d.phone,
            token: t,
          }))
        )
          continue
        const s = await shop(d.storeId)
        await enqueue(d.storeId, {
          channel: 'sms',
          recipient: d.phone,
          body: `${d.name}, running low on ${d.product}? Order again: ${s.origin}/r/${t}\n${stop(s, d.storeId, d.phone)}`,
          dedupeKey: `reorder:${d.ref}`,
        })
        queued++
      }
      for (const storeId of await repo.storeIds()) {
        const s = await shop(storeId)
        if (!s.reviewRequests.on || !(await isOn(storeId, 'reviewRequests'))) continue
        for (const d of await repo.dueReviews(storeId, s.reviewRequests.days, at)) {
          if (
            !(await repo.recordSend(storeId, {
              kind: 'review',
              ref: d.ref,
              phone: d.phone,
              token: token(),
            }))
          )
            continue
          await enqueue(storeId, {
            channel: 'sms',
            recipient: d.phone,
            body: `${d.name}, how was order #${d.orderNo} from ${s.name}? Rate it: ${s.origin}/review?o=${d.orderNo}`,
            dedupeKey: `review:${d.ref}`,
          })
          queued++
        }
      }
      return queued
    },
  }
}

export type Marketing = ReturnType<typeof createMarketing>
