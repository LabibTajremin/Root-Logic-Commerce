import type { Slots, Theme } from './_contract'
import { theme as minimal } from './minimal'
import { themeIds, themeLoaders } from './registry.gen'

export type ResolvedTheme = Omit<Theme, 'slots'> & { slots: Slots }

/** Unknown ids (e.g. a removed theme) fall back to minimal; missing slots too. */
export const loadTheme = async (id: string): Promise<ResolvedTheme> => {
  const t = await (themeLoaders[id] ?? themeLoaders.minimal!)()
  return { ...t, slots: { ...(minimal.slots as Slots), ...t.slots } }
}

/** A theme id the registry knows, else null (a forged or removed one). */
export const knownTheme = (id: string | null) =>
  id !== null && (themeIds as readonly string[]).includes(id) ? id : null

/** A theme's sample products, each with its photo's path from the app root (none for most themes). */
export const themeDemo = async (id: string) => {
  const t = await loadTheme(id)
  return (t.demo ?? []).map((d) => ({ ...d, file: `src/themes/${t.id}/demo/${d.image}` }))
}

export { themeIds }
export {
  themeCss,
  type CategoryView,
  type ImageView,
  type Palette,
  type ProductView,
  type StoreView,
  type Theme,
  type ThemeDemoItem,
} from './_contract'
