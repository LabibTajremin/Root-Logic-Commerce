import { campaignChannels, type CampaignChannel } from '@/modules/marketing'

export type CampaignQuery = Record<
  'channel' | 'body' | 'tags' | 'within' | 'quiet' | 'product' | 'district',
  string | undefined
>

/** H6: the "check reach" form's fields as a channel, message and segment. */
export const campaignFrom = (q: CampaignQuery) => ({
  channel: (campaignChannels as readonly string[]).includes(q.channel ?? '')
    ? (q.channel as CampaignChannel)
    : ('sms' as const),
  body: q.body ?? '',
  segment: {
    tags: (q.tags ?? '')
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean),
    orderedWithinDays: q.within || null,
    quietForDays: q.quiet || null,
    productId: q.product || null,
    district: q.district ?? '',
  },
})
