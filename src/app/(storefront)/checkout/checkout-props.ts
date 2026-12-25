import { voiceNotes } from '@/ui/voice-notes'
import { payOptions } from '@/modules/payments'
import { runtime } from '@/server/runtime'
import { storefront } from '../storefront'

const KEYS = [
  'details',
  'address',
  'payment',
  'name',
  'phone',
  'email',
  'district',
  'area',
  'addressLine',
  'note',
  'zone',
  'place',
  'summary',
  'total',
  'empty',
  'guest',
  'otpTitle',
  'otpSent',
  'otpCode',
  'verify',
  'emailRequired',
  'altPhone',
  'preferredTime',
  'time_any',
  'time_morning',
  'time_afternoon',
  'time_evening',
  'giftWrap',
  'qty',
  'remove',
  'removeSure',
  'placing',
  'trustCod',
  'trustCheck',
  'trustReturn',
  'discount',
  'haveCode',
  'applyCode',
  'draftConsent',
  'draftRestored',
  'pickDistrict',
  'districtList',
  'districtNone',
  'thanaHint',
  'phoneHint',
  'shareLocation',
  'locationAdded',
  'locationFilled',
  'locationFailed',
  'locationFinding',
  'packSaving',
  'comboSaving',
  'credits',
  'giftCode',
  'usePoints',
  'checkCredits',
  'voiceName',
  'voicePhone',
  'voiceAddress',
  'voiceListening',
  'voiceWorking',
  'voiceFilled',
]

/** What the checkout form needs, shared by checkout and landing pages (H5). */
export const checkoutProps = async () => {
  const [{ business, moneyFormat, t, on, store }, { container }] = await Promise.all([
    storefront(),
    runtime(),
  ])
  const offer = await container.payments.offer(store.id)
  return {
    zones: business.deliveryZones,
    labels: {
      ...Object.fromEntries(KEYS.map((k) => [k, t(`checkout.${k}`)])),
      subtotal: t('shop.subtotal'),
      cod: t('shop.cod'),
      continue: t('shop.continue'),
    },
    moneyFormat,
    fields: business.checkout,
    coupons: on('coupons'),
    freeRule: business.freeShipping,
    address: business.address,
    combos: on('combos') ? business.combos : [],
    // I4: say your details instead of typing them.
    voice: on('aiVoice') ? t('ai.speechLang') : null,
    voiceNotes: voiceNotes(t),
    // C8/C9: a gift card box and the points tick-box, with those modules on.
    credits:
      on('giftCards') || (on('rewardPoints') && business.points.on)
        ? { gift: on('giftCards'), points: on('rewardPoints') && business.points.on }
        : null,
    // C11: how this shop takes payment online, if it does.
    pay:
      offer &&
      payOptions(offer.mode).map((o) => ({
        value: o.value,
        label: t(`checkout.${o.key}`, { provider: t(`payments.p.${offer.provider}`) }),
      })),
  }
}
