import { validate } from '@/modules/shared'
import {
  formatCode,
  giftCardInput,
  normalizeCode,
  pointsEarned,
  pointsSpend,
  type GiftCardInput,
  type PointsRule,
} from '../domain/loyalty'

export type GiftCard = {
  id: string
  code: string
  initial: number
  balance: number
  note: string
  expiresOn: string | null
  createdAt: Date
}
export type PointsKind = 'earn' | 'redeem' | 'reverse'

export type LoyaltyRepo = {
  addCard(
    storeId: string,
    c: { code: string; amount: number; note: string; expiresOn: string | null },
  ): Promise<void>
  cards(storeId: string): Promise<GiftCard[]>
  /** A usable card (not expired on `day`), by its normalized code. */
  card(storeId: string, code: string, day: string): Promise<GiftCard | null>
  /** Takes up to `max` off the balance atomically and records it; what was taken. */
  redeem(storeId: string, cardId: string, orderId: string, max: number): Promise<number>
  ledger(
    storeId: string,
    cardId: string,
  ): Promise<{ amount: number; orderNo: number | null; createdAt: Date }[]>
  /** Points still usable for this phone on `at` (expired earnings left out, never below 0). */
  balance(storeId: string, phone: string, at: Date): Promise<number>
  /** One row per order and kind; false when it was recorded before. */
  addPoints(
    storeId: string,
    p: { phone: string; points: number; kind: PointsKind; orderId: string; expiresAt: Date | null },
  ): Promise<boolean>
  /**
   * When a spend made now lapses: with the points it used up (the latest usable earning),
   * or never if any of them never lapse.
   */
  spendLapse(storeId: string, phone: string, at: Date): Promise<Date | null>
  /** What an order earned, if anything. */
  earnedBy(storeId: string, orderId: string): Promise<{ phone: string; points: number } | null>
}

/** C8 gift cards and C9 reward points: both pay part of an order, recorded as a credit. */
export const createLoyalty = ({
  repo,
  credit,
  order,
  rule,
  isOn,
  code,
  now = () => new Date(),
}: {
  repo: LoyaltyRepo
  /** Adds to what the order has been paid (C11), with a reference. */
  credit: (storeId: string, orderId: string, amount: number, ref: string) => Promise<void>
  order: (storeId: string, orderId: string) => Promise<{ phone: string; total: number } | null>
  rule: (storeId: string) => Promise<PointsRule>
  isOn: (storeId: string, id: 'giftCards' | 'rewardPoints') => Promise<boolean>
  /** 12 random characters from an unambiguous alphabet. */
  code: () => string
  now?: () => Date
}) => {
  const today = () => new Date(now().getTime() + 6 * 3_600_000).toISOString().slice(0, 10)
  const pointsOn = async (storeId: string) => {
    const r = await rule(storeId)
    return r.on && (await isOn(storeId, 'rewardPoints')) ? r : null
  }
  return {
    async issue(storeId: string, input: GiftCardInput) {
      const c = validate(giftCardInput, input)
      const raw = code()
      await repo.addCard(storeId, {
        code: raw,
        amount: c.amount,
        note: c.note,
        expiresOn: c.expiresOn,
      })
      return formatCode(raw)
    },
    cards: async (storeId: string) =>
      (await repo.cards(storeId)).map((c) => ({ ...c, code: formatCode(c.code) })),
    ledger: (storeId: string, cardId: string) => repo.ledger(storeId, cardId),
    /** Checkout's "Check": the card's balance, or null for an unknown or expired code. */
    async checkCard(storeId: string, typed: string) {
      if (!(await isOn(storeId, 'giftCards'))) return null
      const c = await repo.card(storeId, normalizeCode(typed), today())
      return c && c.balance > 0 ? c.balance : null
    },
    /** The shopper's usable points and what they are worth; null with points off. */
    async points(storeId: string, phone: string) {
      const r = await pointsOn(storeId)
      if (!r) return null
      const balance = await repo.balance(storeId, phone, now())
      return { balance, worth: balance * r.pointValue }
    },
    /**
     * After the order is placed: the gift card, then points, pay what they can of `due`.
     * What they paid in all.
     */
    async apply(
      storeId: string,
      o: { id: string; phone: string; due: number },
      use: { giftCode: string; points: boolean },
    ) {
      let due = o.due
      if (use.giftCode.trim() && (await isOn(storeId, 'giftCards'))) {
        // Checked before the order was placed; lapsed since (or spent elsewhere): skipped.
        const c = await repo.card(storeId, normalizeCode(use.giftCode), today())
        const used = c ? await repo.redeem(storeId, c.id, o.id, due) : 0
        if (used > 0) await credit(storeId, o.id, used, `GIFT-${c!.code.slice(-4)}`)
        due -= used
      }
      const r = use.points ? await pointsOn(storeId) : null
      if (r && due > 0) {
        const spend = pointsSpend(await repo.balance(storeId, o.phone, now()), due, r)
        if (spend.points > 0) {
          await repo.addPoints(storeId, {
            phone: o.phone,
            points: -spend.points,
            kind: 'redeem',
            orderId: o.id,
            expiresAt: await repo.spendLapse(storeId, o.phone, now()),
          })
          await credit(storeId, o.id, spend.amount, 'POINTS')
          due -= spend.amount
        }
      }
      return o.due - due
    },
    /** Event: a delivered order earns points once. */
    async onDelivered(storeId: string, orderId: string) {
      const r = await pointsOn(storeId)
      const o = r && (await order(storeId, orderId))
      if (!r || !o) return
      const points = pointsEarned(o.total, r)
      if (points === 0) return
      const expiresAt = r.expiryDays ? new Date(now().getTime() + r.expiryDays * 86_400_000) : null
      await repo.addPoints(storeId, { phone: o.phone, points, kind: 'earn', orderId, expiresAt })
    },
    /** Event: a returned order takes back what it earned and is still unspent, once. */
    async onReturned(storeId: string, orderId: string) {
      const e = await repo.earnedBy(storeId, orderId)
      const back = e ? Math.min(e.points, await repo.balance(storeId, e.phone, now())) : 0
      if (back === 0) return
      await repo.addPoints(storeId, {
        phone: e!.phone,
        points: -back,
        kind: 'reverse',
        orderId,
        expiresAt: await repo.spendLapse(storeId, e!.phone, now()),
      })
    },
  }
}

export type Loyalty = ReturnType<typeof createLoyalty>
