// I7: what each AI feature may use per month, and what that use costs.

export const aiFeatures = ['chat', 'image', 'admin', 'copy', 'voice'] as const
export type AiFeature = (typeof aiFeatures)[number]

/** The plan entitlement that unlocks each feature (copy helpers ride on "Do it with AI"). */
export const aiEntitlement = {
  chat: 'aiChat',
  image: 'aiImage',
  admin: 'aiAdmin',
  copy: 'aiAdmin',
  voice: 'aiVoice',
} as const satisfies Record<AiFeature, string>

/** Monthly units (chat replies, images, admin requests, rewrites, voice orders). */
export const defaultCaps: Record<AiFeature, number> = {
  chat: 1000,
  image: 20,
  admin: 300,
  copy: 200,
  voice: 100,
}
// aiImagePro raises the try-on cap (spec §14 I3).
export const imageProCap = 100

/** A store's cap: a SUPER_ADMIN override wins, then the plan default. */
export const capFor = (feature: AiFeature, override: number | undefined, imagePro: boolean) =>
  override ?? (feature === 'image' && imagePro ? imageProCap : defaultCaps[feature])

/** USD per million tokens = micro-dollars per token. */
export const modelPrices: Record<string, { input: number; output: number; cacheRead: number }> = {
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheRead: 0.01 },
}

export type TokenUse = {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
}

/** Estimated cost in micro-dollars; cache writes bill at 1.25 × input. */
export const tokenCost = (model: string, u: TokenUse) => {
  const p = modelPrices[model] ?? modelPrices['claude-opus-5-5']!
  return Math.round(
    u.input * p.input +
      u.cacheWrite * p.input * 1.25 +
      u.cacheRead * p.cacheRead +
      u.output * p.output,
  )
}

/** The usage month in Bangladesh time (UTC+6), e.g. "2026-11". */
export const periodOf = (now: Date) =>
  new Date(now.getTime() + 6 * 3_600_000).toISOString().slice(0, 7)

/** Share of the cap used, 0–100, for the bar. */
export const usedPercent = (units: number, cap: number) =>
  cap <= 0 ? 100 : Math.min(100, Math.round((units / cap) * 100))
