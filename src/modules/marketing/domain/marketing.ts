import { z } from 'zod'

export const campaignChannels = ['sms', 'whatsapp', 'email'] as const
export type CampaignChannel = (typeof campaignChannels)[number]

const days = z.coerce.number().int().min(1).max(3650).nullable().default(null)

/** H6: who a campaign goes to; every set filter must match. */
export const segmentSchema = z.object({
  tags: z.array(z.string().trim().toLowerCase().min(1).max(40)).max(10).default([]),
  orderedWithinDays: days,
  quietForDays: days,
  productId: z.uuid().nullable().default(null),
  district: z.string().trim().max(60).default(''),
})
export type Segment = z.infer<typeof segmentSchema>

export const campaignInput = z.object({
  name: z.string().trim().min(1).max(80),
  channel: z.enum(campaignChannels),
  body: z.string().trim().min(1).max(1000),
  segment: segmentSchema,
  sendAt: z.date(),
})
export type CampaignInput = z.input<typeof campaignInput>

/** SMS parts: 160 plain / 70 Bangla characters, or 153 / 67 each when split. */
export const smsParts = (text: string) => {
  const unicode = /[^\u0000-\u007f]/.test(text)
  const n = [...text].length
  return n <= (unicode ? 70 : 160) ? 1 : Math.ceil(n / (unicode ? 67 : 153))
}

// Typical Bangladeshi gateway prices in poisha; email goes through the store's own mailer.
const PRICE = { sms: 35, whatsapp: 90, email: 0 } as const

/** Expected cost in poisha for this many recipients. */
export const campaignCost = (channel: CampaignChannel, body: string, recipients: number) =>
  recipients * (channel === 'sms' ? smsParts(body) * PRICE.sms : PRICE[channel])

/** Fills {name}, {store} and {link}; unknown placeholders stay as typed. */
export const fill = (body: string, vars: Record<string, string>) =>
  body.replace(/\{(\w+)\}/g, (m, k: string) => vars[k] ?? m)

/** H7: "remind after N days" per product. */
export const reorderRuleInput = z.object({
  productId: z.uuid(),
  days: z.coerce.number().int().min(1).max(365),
})

/** H8: ask for a review N days after delivery. */
export const reviewRequestSchema = z
  .object({
    on: z.boolean().default(false),
    days: z.coerce.number().int().min(1).max(60).default(3),
  })
  .prefault({})
export type ReviewRequest = z.infer<typeof reviewRequestSchema>
