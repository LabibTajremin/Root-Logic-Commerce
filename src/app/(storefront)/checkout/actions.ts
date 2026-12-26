'use server'

import { randomUUID } from 'node:crypto'
import { cookies } from 'next/headers'
import type { VoiceFields } from '@/modules/ai'
import { otpTarget } from '@/modules/messages'
import { placeFromGeo } from '@/modules/orders'
import { PLACED_COOKIE, previewValue } from '@/server/preview'
import { runtime } from '@/server/runtime'
import { actionError } from '../action-error'
import { shopRulesOf, zoneFor } from '@/server/shop-rules'
import { currentIp } from '@/server/request'
import { origin } from '../origin'
import { shopper } from '../shopper'

export type PlaceResult =
  { error: string } | { otp: string } | { orderNo: number; payUrl: string | null }
export type Quote = { error: string } | { discount: number; couponCode: string | null }

const DEVICE_COOKIE = 'rlc-dev'
const optional = (v: string) => v.trim() || null
// Fields a shop switched off are simply missing from the form.
const field = (form: FormData, k: string) => String(form.get(k) ?? '')

export const placeOrder = async (form: FormData): Promise<PlaceResult> => {
  const [
    {
      orders,
      drafts,
      otp,
      fraud,
      on,
      store,
      business,
      limits,
      landing,
      payments,
      loyalty,
      affiliates,
      t,
    },
    ip,
  ] = await Promise.all([shopper(), currentIp()])
  const f = (k: string) => field(form, k)
  try {
    limits.checkout.assert(`${store.id}:${ip}`)
    const email = optional(f('email'))
    if (business.checkout.email === 'required' && !email)
      return { error: t('error.checkout.email') }
    // D2: a phone with a poor courier record may be held or asked for an SMS code.
    const risk = on('fraudCheck')
      ? await fraud.scoreCheck(store.id, f('phone'), business.fraud.score)
      : null
    // With a verification channel on (or the score rule asking), the first submit only sends the code.
    const check = otpTarget(risk === 'otp' ? { sms: true, email: false } : business.otp, {
      phone: f('phone'),
      email,
    })
    if (check) {
      const code = optional(f('code'))
      if (!code)
        return { otp: await otp.request(store.id, check.channel, check.target, store.name) }
      await otp.verify(store.id, check.target, code)
    }
    // D3/D4: a first-party device id (random, no fingerprinting), kept for a year.
    const jar = await cookies()
    const deviceId = jar.get(DEVICE_COOKIE)?.value ?? randomUUID()
    jar.set(DEVICE_COOKIE, deviceId, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 31536000,
    })
    // C8: a bad gift card code stops here, before there is an order.
    const giftCode = f('giftCode')
    if (giftCode.trim() && (await loyalty.checkCard(store.id, giftCode)) === null)
      return { error: t('error.gift.not_found') }
    const items = JSON.parse(f('items')) as { productId: string; quantity: number }[]
    // H5: an order from a landing page carries the page (its stats) and its pack price.
    const fromPage = f('landingId') ? await landing.orderTerms(store.id, f('landingId'), items) : {}
    const order = await orders.placeOrder(
      store.id,
      {
        name: f('name'),
        phone: f('phone'),
        altPhone: f('altPhone'),
        preferredTime: (f('preferredTime') || 'any') as 'any',
        giftWrap: form.get('giftWrap') === 'on',
        // Always sent: 'null' until the shopper shares a location.
        location: JSON.parse(f('location')),
        email,
        district: f('district'),
        area: f('area'),
        address: f('address'),
        note: optional(f('note')),
        // The district decides, never what the browser says the zone is.
        zoneId: zoneFor(business, f('district')),
        couponCode: f('couponCode'),
        items,
      },
      shopRulesOf(business, on),
      {
        guard: { client: { ip, deviceId }, rules: business.fraud },
        // I2: confirmed from the shop assistant's summary card.
        ...(f('source') === 'chat' && { source: 'chat' as const }),
        ...fromPage,
      },
    )
    if (risk === 'hold')
      await orders.changeStatus(store.id, order.id, 'ON_HOLD', null, 'system: low courier score')
    await drafts.ordered(store.id, f('phone'))
    // C10: this browser may see the order it just placed on the thank-you page, for an hour.
    const { config } = await runtime()
    jar.set(
      PLACED_COOKIE,
      previewValue(config.authSecret, store.id, `${order.orderNo}:${order.phone}`),
      { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 3600 },
    )
    // C11: what is due online goes through the gateway; the order stands either way.
    const placed = (await payments.payable(store.id, order.orderNo))!
    await loyalty.apply(
      store.id,
      { id: order.id, phone: order.phone, due: placed.total },
      { giftCode, points: form.get('usePoints') === 'on' },
    )
    // H9: an order that came through an affiliate link earns them commission on delivery.
    await affiliates.attribute(
      store.id,
      { id: order.id, goods: placed.total - placed.deliveryCharge },
      jar.get('rlc-ref')?.value,
    )
    const payUrl = await payments.begin(
      store.id,
      (await payments.payable(store.id, order.orderNo))!,
      f('pay') === 'online',
      await origin(),
    )
    return { orderNo: order.orderNo, payUrl }
  } catch (e) {
    return actionError(t, e, 'checkout')
  }
}

/** C2: the discount a code (or, with none typed, the best automatic coupon) gives this cart. */
export const quoteOrder = async (form: FormData): Promise<Quote> => {
  const { orders, store, business, on, t } = await shopper()
  // Every key read is an input of the checkout form.
  const f = (k: string) => String(form.get(k))
  try {
    const q = await orders.quote(
      store.id,
      {
        // Only the cart, zone and code matter for the price; the rest is a placeholder.
        name: 'Quote',
        phone: f('phone') || '01700000000',
        district: 'Dhaka',
        area: 'Dhaka',
        address: 'Quote only',
        zoneId: zoneFor(business, f('district')),
        couponCode: f('couponCode'),
        items: JSON.parse(f('items')),
      },
      shopRulesOf(business, on),
    )
    return { discount: q.discount, couponCode: q.couponCode }
  } catch (e) {
    return actionError(t, e, 'quote')
  }
}

/** C1: what the shopper has typed so far (only once the phone is valid; skipped quietly otherwise). */
export const saveDraft = async (form: FormData): Promise<void> => {
  const [{ drafts, store, business }, ip] = await Promise.all([shopper(), currentIp()])
  const f = (k: string) => field(form, k)
  await drafts.save(store.id, ip, {
    phone: f('phone'),
    name: f('name'),
    email: f('email'),
    district: f('district'),
    area: f('area'),
    address: f('address'),
    note: f('note'),
    zoneId: zoneFor(business, f('district')),
    items: JSON.parse(f('items')),
  })
}

/** C8/C9: "Check" — the gift card's balance and the phone's points, as one line. */
export const checkCredits = async (form: FormData) => {
  const { loyalty, store, t, money } = await shopper()
  const code = field(form, 'giftCode').trim()
  const card = code ? await loyalty.checkCard(store.id, code) : undefined
  const points = await loyalty.points(store.id, field(form, 'phone'))
  return [
    card === undefined
      ? ''
      : card === null
        ? t('checkout.giftBad')
        : t('checkout.giftBalance', { amount: money(card) }),
    points
      ? t('checkout.pointsBalance', { points: points.balance, worth: money(points.worth) })
      : '',
  ]
    .filter(Boolean)
    .join(' ')
}

/** I4: a spoken order's words to checkout fields (the shopper checks them before placing). */
export const voiceFill = async (said: string): Promise<VoiceFields | { error: string }> => {
  const { voice, store, t } = await shopper()
  try {
    return await voice.extract(store.id, said)
  } catch (e) {
    return actionError(t, e, 'voice')
  }
}

/** C5: a shared location → district, area and street address (empty when nothing is known). */
export const placeAt = async (lat: number, lng: number) => {
  const { geocoder } = await shopper()
  return placeFromGeo(await geocoder.reverse(lat, lng))
}
