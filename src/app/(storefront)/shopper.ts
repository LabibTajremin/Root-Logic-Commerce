import { cache } from 'react'
import { translate } from '@/i18n'
import type { FeatureId } from '@/modules/plans'
import { formatMoney } from '@/modules/shared'
import { runtime } from '@/server/runtime'
import { currentLocale, currentSettings, currentStore } from '@/server/request'

/**
 * What a shopper's server action or API call needs: the store, its texts and the services —
 * not the theme, layout or listings a page renders (those live in `storefront()`).
 */
export const shopper = cache(async () => {
  const [store, locale, { design, business }, { container }] = await Promise.all([
    currentStore(),
    currentLocale(),
    currentSettings(),
    runtime(),
  ])
  const active = new Set(
    (await container.features.list(store.id)).filter((f) => f.active).map((f) => f.id),
  )
  return {
    ...container,
    store: { ...store, name: design.brand.name },
    locale,
    business,
    t: (k: string, v?: Record<string, string | number>) =>
      translate(locale, k, v, business.texts[locale]),
    money: (minor: number) =>
      formatMoney(minor, { banglaDigits: business.banglaDigits, currency: business.currency }),
    /** Is this module switched on (J5) for the store? */
    on: (id: FeatureId) => active.has(id),
  }
})
