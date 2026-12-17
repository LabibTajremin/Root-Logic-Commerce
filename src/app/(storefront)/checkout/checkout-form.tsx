'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition, type ComponentProps, type FormEvent, type ReactNode } from 'react'
import { normalizeBdPhone } from '@/modules/customers'
import {
  bdDistricts,
  detectZone,
  freeShipping,
  type AddressRule,
  type FreeShippingRule,
} from '@/modules/orders/client'
import { comboSaving, type Combo } from '@/modules/deals/client'
import { formatMoney, type MoneyFormat } from '@/modules/shared'
import { cart, useCart, type CartLine } from '../cart-store'
import { preciseLocation } from '@/ui/precise-location'
import { SpeakInto } from '@/ui/speak-into'
import { fillField } from '@/ui/use-speech'
import type { VoiceNotes } from '@/ui/voice-notes'
import {
  checkCredits,
  placeAt,
  placeOrder,
  quoteOrder,
  saveDraft,
  voiceFill,
  type Quote,
} from './actions'

// C1: this browser's own copy of what was typed (the shop's copy is the server draft).
const KEPT = 'rlc-checkout'
let typed: ReturnType<typeof setTimeout> | undefined
/** Ref callback: the form mounts once the cart is known, then gets the kept fields back. */
const restore = (form: HTMLFormElement) => {
  const raw = localStorage.getItem(KEPT)
  if (raw) {
    const fields = [...form.querySelectorAll<HTMLInputElement>('[data-kept]')]
    // A field the shop switched on since keeps its own (empty) value.
    const kept = {
      ...Object.fromEntries(fields.map((el) => [el.name, el.value])),
      ...JSON.parse(raw),
    }
    for (const el of fields) el.value = kept[el.name]
    form.querySelector<HTMLElement>('[data-restored]')!.hidden = false
  }
  // Leaving checkout drops a draft save still waiting to go.
  return () => clearTimeout(typed)
}

type Zone = { id: string; label: string; charge: number }

const Input = ({
  id,
  label,
  hint,
  mic,
  ...rest
}: { id: string; label?: string; hint?: string; mic?: ReactNode } & ComponentProps<'input'>) => (
  <div className="flex flex-col gap-1.5">
    <label htmlFor={id} className="text-sm font-semibold">
      {label}
    </label>
    <div className="flex flex-wrap gap-2">
      <input
        id={id}
        name={id}
        className="min-h-11 min-w-0 flex-1 basis-0 rounded-control border border-line bg-surface px-3"
        aria-describedby={hint && `${id}-hint`}
        {...rest}
      />
      {mic}
    </div>
    {hint && (
      <p id={`${id}-hint`} className="text-xs text-muted">
        {hint}
      </p>
    )}
  </div>
)

const Section = ({ title, children }: { title?: string; children: ReactNode }) => (
  <fieldset className="flex min-w-0 flex-col gap-4 rounded-card border border-line bg-surface p-5">
    <legend className="px-1 font-heading text-lg">{title}</legend>
    {children}
  </fieldset>
)

type Fields = {
  email: 'off' | 'optional' | 'required'
  altPhone: boolean
  preferredTime: boolean
  giftWrap: boolean
}

export const CheckoutForm = ({
  zones,
  labels: L,
  moneyFormat,
  fields,
  coupons,
  freeRule,
  address,
  landing,
  combos,
  pay,
  credits,
  voice,
  voiceNotes,
}: {
  zones: Zone[]
  labels: Record<string, string>
  moneyFormat: MoneyFormat
  /** C6: the extra fields this shop asks for. */
  fields: Fields
  /** C2: show the "Have a code?" box (the coupons module is on). */
  coupons: boolean
  freeRule: FreeShippingRule
  /** C4/C17: district suggestions and the zone each district means. */
  address: AddressRule
  /** A9: the shop's combos (empty while the module is off). */
  combos: Combo[]
  /** C11: the payment choices when the shop takes payment online (first one picked). */
  pay?: { value: string; label: string }[] | null
  /** C8/C9: a gift card box and/or the points tick-box. */
  credits?: { gift: boolean; points: boolean } | null
  /** I4: the speech language, with voice ordering on. */
  voice?: string | null
  voiceNotes: VoiceNotes
  /** H5: a landing page's own order — one product, the pack's quantity and saving; the cart is left alone. */
  landing?: { id: string; line: CartLine; saving: number; setQty: (qty: number) => void }
}) => {
  const cartItems = useCart()
  const items = landing ? [landing.line] : cartItems
  const setQty = landing ? (_: string, qty: number) => landing.setQty(qty) : cart.setQty
  const router = useRouter()
  const [zoneId, setZoneId] = useState(zones[0]!.id)
  const [error, setError] = useState('')
  const [otpTo, setOtpTo] = useState('')
  const [credit, setCredit] = useState('')
  const [pending, start] = useTransition()
  // C18: removing a line asks once more (the button turns into "Tap again to remove").
  const [removing, setRemoving] = useState('')
  // C5: the device's position, asked for only when the shopper taps the button.
  const [loc, setLoc] = useState<{ lat: number; lng: number; accuracy: number } | null>(null)
  const [locFailed, setLocFailed] = useState(false)
  const [placed, setPlaced] = useState(false)
  const [voiceNote, setVoiceNote] = useState('')
  // I4: a mic beside a field (only with voice ordering on and a browser that hears speech).
  const mic = (
    target: string,
    kind: 'name' | 'phone' | 'text',
    speak: string,
    onText?: (said: string) => void,
  ) =>
    voice && (
      <SpeakInto
        target={target}
        lang={voice}
        kind={kind}
        onText={onText}
        notes={voiceNotes}
        labels={{ speak, listening: L.voiceListening! }}
      />
    )
  // A spoken address also names the area and district: the AI splits it into those fields.
  const hearAddress = (said: string) => {
    setVoiceNote(L.voiceWorking!)
    start(async () => {
      const r = await voiceFill(`address: ${said}`)
      if ('error' in r) return setVoiceNote(r.error)
      for (const [id, v] of Object.entries(r)) fillField(id, v)
      setVoiceNote(L.voiceFilled!)
    })
  }
  const [finding, setFinding] = useState(false)
  const locate = () => {
    setFinding(true)
    preciseLocation().then(
      (coords) => {
        const at = {
          lat: coords.latitude,
          lng: coords.longitude,
          accuracy: Math.round(coords.accuracy),
        }
        setFinding(false)
        setLocFailed(false)
        setLoc(at)
        // The spot's district, thana and street go into the form for the shopper to check.
        start(async () => {
          const place = await placeAt(at.lat, at.lng)
          for (const [id, v] of Object.entries(place)) fillField(id, v)
          setPlaced(Object.values(place).some(Boolean))
        })
      },
      () => (setFinding(false), setLocFailed(true)),
    )
  }
  // C17: the zone the typed address points to (shown as a chip; the shopper can still change it).
  const [detected, setDetected] = useState<string | null>(null)
  const onType = (e: FormEvent<HTMLFormElement>) => {
    const form = e.currentTarget
    const data = new FormData(form)
    // Only address typing re-guesses, so a zone the shopper picked stays picked.
    if (['district', 'area', 'address'].includes((e.target as HTMLInputElement).name)) {
      const z = detectZone(
        ['district', 'area', 'address'].map((k) => data.get(k)).join(' '),
        address,
        zones.map((z) => z.id),
      )
      setDetected(z)
      if (z) setZoneId(z)
    }
    const now = Object.fromEntries(
      [...form.querySelectorAll<HTMLInputElement>('[data-kept]')].map((el) => [el.name, el.value]),
    )
    localStorage.setItem(KEPT, JSON.stringify(now))
    clearTimeout(typed)
    // The shop only gets a draft once the phone is a real BD number.
    if (!normalizeBdPhone(now.phone!)) return
    typed = setTimeout(() => void saveDraft(data), 800)
  }
  const money = (m: number) => formatMoney(m, moneyFormat)
  const subtotal = items.reduce((s, l) => s + l.price * l.qty, 0)
  // C3: same rule the server applies when placing.
  const charge = freeShipping(freeRule, {
    subtotal,
    zoneId,
    productIds: items.map((l) => l.productId),
  }).free
    ? 0
    : zones.find((z) => z.id === zoneId)!.charge
  const payload = JSON.stringify(
    items.map((l) => ({ productId: l.productId, variantId: l.variantId, quantity: l.qty })),
  )
  // A quote is only shown for the cart and zone it was made for; placing re-prices anyway.
  const [quote, setQuote] = useState<{ for: string; q: Quote } | null>(null)
  const shown = quote?.for === payload + zoneId ? quote.q : null
  // A9: combos the cart completes (a coupon quote already counts them).
  const comboSave = comboSaving(
    items.map((l) => ({ productId: l.productId, unitPrice: l.price, quantity: l.qty })),
    combos,
  )
  const code = shown && 'couponCode' in shown ? shown.couponCode : null
  const discount = landing
    ? landing.saving
    : shown && 'discount' in shown
      ? shown.discount
      : comboSave
  const applyCode = (form: HTMLFormElement) =>
    start(async () => setQuote({ for: payload + zoneId, q: await quoteOrder(new FormData(form)) }))

  if (items.length === 0)
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-muted">{L.empty}</p>
        <Link href="/" className="font-semibold underline">
          {L.continue}
        </Link>
      </div>
    )

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    // A pending draft save must not land after the order (it would leave a stale draft).
    clearTimeout(typed)
    setError('')
    start(async () => {
      const r = await placeOrder(form)
      if ('error' in r) return setError(r.error)
      if ('otp' in r) return (setError(''), setOtpTo(r.otp))
      localStorage.removeItem(KEPT)
      // C11: off to the payment gateway (the router leaves for other sites by itself); it
      // sends the shopper back to the thank-you page.
      router.push(r.payUrl ?? `/order/${r.orderNo}`)
      if (!landing) cart.clear()
    })
  }

  return (
    <form
      ref={restore}
      onSubmit={submit}
      onInput={onType}
      aria-busy={pending}
      className="grid gap-6 md:grid-cols-[1fr_360px]"
    >
      <div className="flex flex-col gap-6">
        <p
          role="status"
          data-restored
          hidden
          className="rounded-control bg-soft p-3 text-sm font-semibold"
        >
          {L.draftRestored}
        </p>
        <Section title={L.details}>
          <Input
            id="name"
            data-kept
            label={L.name}
            mic={mic('name', 'name', L.voiceName!)}
            required
            minLength={2}
            maxLength={100}
            autoComplete="name"
          />
          <Input
            id="phone"
            data-kept
            label={L.phone}
            hint={L.phoneHint}
            required
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="01XXXXXXXXX"
            mic={mic('phone', 'phone', L.voicePhone!)}
          />
          {fields.email !== 'off' && (
            <Input
              id="email"
              data-kept
              label={fields.email === 'required' ? L.emailRequired : L.email}
              type="email"
              autoComplete="email"
              required={fields.email === 'required'}
            />
          )}
          {fields.altPhone && (
            <Input
              id="altPhone"
              data-kept
              label={L.altPhone}
              type="tel"
              inputMode="tel"
              placeholder="01XXXXXXXXX"
            />
          )}
        </Section>
        <Section title={L.address}>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={locate}
              disabled={finding}
              className="min-h-11 rounded-control border border-line px-4 text-sm font-semibold"
            >
              {L.shareLocation}
            </button>
            <input type="hidden" name="location" value={JSON.stringify(loc)} />
            <p role="status" className="text-sm" data-testid="location">
              {finding
                ? L.locationFinding
                : loc
                  ? (placed ? L.locationFilled! : L.locationAdded!).replace(
                      '{{m}}',
                      String(loc.accuracy),
                    )
                  : locFailed && L.locationFailed}
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="district"
              data-kept
              label={L.district}
              required
              minLength={2}
              list={address.mode === 'picker' ? 'bd-districts' : undefined}
            />
            <Input id="area" data-kept label={L.area} required minLength={2} />
          </div>
          <p className="text-xs text-muted">{L.thanaHint}</p>
          {address.mode === 'picker' && (
            <datalist id="bd-districts">
              {bdDistricts
                .flatMap((d) => [d.en, d.bn])
                .map((n) => (
                  <option key={n} value={n} />
                ))}
            </datalist>
          )}
          <Input
            id="address"
            data-kept
            label={L.addressLine}
            required
            minLength={5}
            autoComplete="street-address"
            mic={mic('address', 'text', L.voiceAddress!, hearAddress)}
          />
          <p role="status" className="text-sm empty:hidden" data-testid="voice-note">
            {voiceNote}
          </p>
          <Input id="note" data-kept label={L.note} maxLength={500} />
          {fields.preferredTime && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="preferredTime" className="text-sm font-semibold">
                {L.preferredTime}
              </label>
              <select
                id="preferredTime"
                name="preferredTime"
                className="min-h-11 rounded-control border border-line bg-surface px-3"
              >
                {(['any', 'morning', 'afternoon', 'evening'] as const).map((p) => (
                  <option key={p} value={p}>
                    {L[`time_${p}`]}
                  </option>
                ))}
              </select>
            </div>
          )}
          {fields.giftWrap && (
            <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
              <input type="checkbox" name="giftWrap" className="size-5" />
              {L.giftWrap}
            </label>
          )}
        </Section>
        <Section title={L.zone}>
          {detected && (
            <p
              data-testid="zone-detected"
              className="w-fit rounded-full bg-soft px-3 py-1 text-sm font-semibold"
            >
              {L.zoneDetected!.replace('{{zone}}', zones.find((z) => z.id === detected)!.label)}
            </p>
          )}
          {zones.map((z) => (
            <label
              key={z.id}
              className="flex min-h-11 items-center gap-3 rounded-control border border-line px-3"
            >
              <input
                type="radio"
                name="zoneId"
                value={z.id}
                checked={z.id === zoneId}
                onChange={() => setZoneId(z.id)}
              />
              <span className="flex-1">{z.label}</span>
              <span className="font-semibold">{money(z.charge)}</span>
            </label>
          ))}
        </Section>
        {credits && (
          <Section title={L.credits}>
            {credits.gift && <Input id="giftCode" label={L.giftCode} autoComplete="off" />}
            {credits.points && (
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" name="usePoints" className="size-5" />
                {L.usePoints}
              </label>
            )}
            <button
              type="button"
              onClick={(e) => {
                const form = new FormData(e.currentTarget.form!)
                start(async () => setCredit(await checkCredits(form)))
              }}
              className="min-h-11 w-fit rounded-control border border-line px-4 text-sm font-semibold"
            >
              {L.checkCredits}
            </button>
            <p role="status" data-testid="credits" className="text-sm">
              {credit}
            </p>
          </Section>
        )}
        <Section title={L.payment}>
          {pay ? (
            pay.map((o, i) => (
              <label key={o.value} className="flex min-h-11 items-center gap-3 text-sm">
                <input
                  type="radio"
                  name="pay"
                  value={o.value}
                  defaultChecked={i === 0}
                  className="size-5"
                />
                {o.label}
              </label>
            ))
          ) : (
            <p className="text-sm">{L.cod}</p>
          )}
        </Section>
      </div>
      <aside className="flex h-fit flex-col gap-3 rounded-card border border-line bg-surface p-5">
        <h2 className="font-heading text-lg">{L.summary}</h2>
        <ul className="flex flex-col gap-2 text-sm">
          {items.map((l) => (
            <li key={l.id} className="flex flex-col gap-1 border-b border-line pb-2">
              <span className="flex justify-between gap-2">
                <span>{l.name}</span>
                <span>{money(l.price * l.qty)}</span>
              </span>
              {/* C18: change the order without leaving checkout. */}
              <span
                role="group"
                aria-label={`${L.qty}: ${l.name}`}
                className="flex items-center gap-1"
              >
                <button
                  type="button"
                  aria-label="−"
                  onClick={() => setQty(l.id, l.qty - 1)}
                  className="size-9 rounded-control border border-line"
                >
                  −
                </button>
                <output className="w-6 text-center">{l.qty}</output>
                <button
                  type="button"
                  aria-label="+"
                  onClick={() => setQty(l.id, l.qty + 1)}
                  className="size-9 rounded-control border border-line"
                >
                  +
                </button>
                {!landing && (
                  <button
                    type="button"
                    onClick={() => (removing === l.id ? cart.remove(l.id) : setRemoving(l.id))}
                    className="ms-auto min-h-9 px-2 text-danger underline"
                  >
                    {removing === l.id ? L.removeSure : L.remove}
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
        <p className="flex justify-between border-t border-line pt-3 text-sm">
          <span>{L.subtotal}</span>
          <span>{money(subtotal)}</span>
        </p>
        <p className="flex justify-between text-sm">
          <span>{L.zone}</span>
          <span>{money(charge)}</span>
        </p>
        {discount > 0 && (
          <p className="flex justify-between text-sm text-success" data-testid="checkout-discount">
            <span>{landing ? L.packSaving : code ? `${L.discount} (${code})` : L.comboSaving}</span>
            <span>−{money(discount)}</span>
          </p>
        )}
        <p className="flex justify-between text-lg font-semibold">
          <span>{L.total}</span>
          <span data-testid="checkout-total">{money(subtotal + charge - discount)}</span>
        </p>
        <input type="hidden" name="items" value={payload} />
        {landing && <input type="hidden" name="landingId" value={landing.id} />}
        {coupons && !landing && (
          <div className="flex flex-col gap-1.5">
            <label htmlFor="couponCode" className="text-sm font-semibold">
              {L.haveCode}
            </label>
            <div className="flex gap-2">
              <input
                id="couponCode"
                name="couponCode"
                autoComplete="off"
                enterKeyHint="done"
                // A changed code makes the last answer (and its error) stale, so it goes.
                onChange={() => (setQuote(null), setError(''))}
                // The phone keyboard's Go checks the code; it must not place the order.
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return
                  e.preventDefault()
                  applyCode(e.currentTarget.form!)
                }}
                className="min-h-11 min-w-0 flex-1 rounded-control border border-line bg-surface px-3 uppercase"
              />
              <button
                type="button"
                onClick={(e) => applyCode(e.currentTarget.form!)}
                className="min-h-11 rounded-control border border-line px-3 text-sm font-semibold"
              >
                {L.applyCode}
              </button>
            </div>
            {shown && 'error' in shown && (
              <p role="alert" className="rlc-note" data-tone="danger">
                {shown.error}
              </p>
            )}
          </div>
        )}
        {otpTo && (
          <div className="flex flex-col gap-2 rounded-control bg-soft p-3">
            <p className="font-semibold">{L.otpTitle}</p>
            <p className="text-sm">{L.otpSent!.replace('{{to}}', otpTo)}</p>
            <Input
              id="code"
              label={L.otpCode}
              required
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
            />
          </div>
        )}
        {error && (
          <p role="alert" className="rlc-note" data-tone="danger">
            {error}
          </p>
        )}
        {/* C19: one big button; disabled while placing, so a double tap can't order twice. */}
        <button
          disabled={pending}
          className="inline-flex min-h-14 items-center justify-center rounded-control bg-button px-4 text-lg font-semibold text-button-text disabled:opacity-60"
        >
          {pending ? L.placing : otpTo ? L.verify : L.place}
        </button>
        <ul className="flex flex-col gap-1 text-xs text-muted">
          {[L.trustCod, L.trustCheck, L.trustReturn].map((x) => (
            <li key={x}>✓ {x}</li>
          ))}
        </ul>
        <p className="text-xs text-muted">{L.guest}</p>
        <p className="text-xs text-muted">{L.draftConsent}</p>
      </aside>
    </form>
  )
}
