import { DomainError } from '@/modules/shared'
import {
  aiEntitlement,
  aiFeatures,
  capFor,
  periodOf,
  tokenCost,
  usedPercent,
  type AiFeature,
  type TokenUse,
} from '../domain/usage'

export type UsageRow = {
  feature: AiFeature
  units: number
  inputTokens: number
  outputTokens: number
  costMicros: number
}

export type AiUsageRepo = {
  /** Atomically adds one unit while the month's units are below cap; false when full. */
  reserve(storeId: string, feature: AiFeature, period: string, cap: number): Promise<boolean>
  refund(storeId: string, feature: AiFeature, period: string): Promise<void>
  addCost(
    storeId: string,
    feature: AiFeature,
    period: string,
    c: { inputTokens: number; outputTokens: number; costMicros: number },
  ): Promise<void>
  month(storeId: string, period: string): Promise<UsageRow[]>
  /** Every store's estimated spend this month (the global budget). */
  totalCost(period: string): Promise<number>
  caps(storeId: string): Promise<Partial<Record<AiFeature, number>>>
  setCap(storeId: string, feature: AiFeature, cap: number | null): Promise<void>
}

type Unlock = (typeof aiEntitlement)[AiFeature]

export const createAiUsage = ({
  repo,
  isOn,
  imagePro,
  budgetUsd,
  now = () => new Date(),
}: {
  repo: AiUsageRepo
  /** The feature's module is granted and switched on (J5). */
  isOn: (storeId: string, id: Unlock) => Promise<boolean>
  /** aiImagePro: the raised try-on cap. */
  imagePro: (storeId: string) => Promise<boolean>
  /** AI_GLOBAL_MONTHLY_BUDGET_USD: once every store together spent this, AI stops. */
  budgetUsd: number
  now?: () => Date
}) => {
  const capOf = async (storeId: string, feature: AiFeature) =>
    capFor(feature, (await repo.caps(storeId))[feature], await imagePro(storeId))
  return {
    /**
     * Take one unit before calling the provider; fails closed (locked, cap reached, budget
     * spent). Call `refund` if the provider errors, `record` with what it actually used.
     */
    async reserve(storeId: string, feature: AiFeature) {
      if (!(await isOn(storeId, aiEntitlement[feature])))
        throw new DomainError('ai.locked', { feature })
      const period = periodOf(now())
      if ((await repo.totalCost(period)) >= budgetUsd * 1_000_000)
        throw new DomainError('ai.budget')
      if (!(await repo.reserve(storeId, feature, period, await capOf(storeId, feature))))
        throw new DomainError('ai.cap', { feature })
      return period
    },
    refund: (storeId: string, feature: AiFeature, period: string) =>
      repo.refund(storeId, feature, period),
    record: (storeId: string, feature: AiFeature, period: string, model: string, u: TokenUse) =>
      repo.addCost(storeId, feature, period, {
        inputTokens: u.input + u.cacheRead + u.cacheWrite,
        outputTokens: u.output,
        costMicros: tokenCost(model, u),
      }),
    /** One image at the provider's price. */
    recordImage: (storeId: string, period: string, costUsd: number) =>
      repo.addCost(storeId, 'image', period, {
        inputTokens: 0,
        outputTokens: 0,
        costMicros: Math.round(costUsd * 1_000_000),
      }),
    /** The usage page: one row per feature for this month. */
    async report(storeId: string) {
      const period = periodOf(now())
      const [rows, caps, pro] = await Promise.all([
        repo.month(storeId, period),
        repo.caps(storeId),
        imagePro(storeId),
      ])
      return {
        period,
        features: await Promise.all(
          aiFeatures.map(async (feature) => {
            const row = rows.find((r) => r.feature === feature)
            const units = row?.units ?? 0
            const cap = capFor(feature, caps[feature], pro)
            return {
              feature,
              units,
              inputTokens: row?.inputTokens ?? 0,
              outputTokens: row?.outputTokens ?? 0,
              costMicros: row?.costMicros ?? 0,
              cap,
              custom: caps[feature] !== undefined,
              percent: usedPercent(units, cap),
              unlocked: await isOn(storeId, aiEntitlement[feature]),
            }
          }),
        ),
      }
    },
    async budget() {
      return { spentMicros: await repo.totalCost(periodOf(now())), budgetUsd }
    },
    /** SUPER_ADMIN: a store's own monthly cap for a feature (null = plan default). */
    async setCap(storeId: string, feature: string, cap: number | null) {
      if (!(aiFeatures as readonly string[]).includes(feature))
        throw new DomainError('ai.unknown_feature', { feature })
      if (cap !== null && (!Number.isInteger(cap) || cap < 0 || cap > 100_000))
        throw new DomainError('ai.bad_cap')
      return repo.setCap(storeId, feature as AiFeature, cap)
    },
  }
}

export type AiUsage = ReturnType<typeof createAiUsage>
