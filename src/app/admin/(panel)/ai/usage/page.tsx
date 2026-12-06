import type { Metadata } from 'next'
import Link from 'next/link'
import { ActionForm } from '@/ui/action-form'
import { Badge, Card, LockBadge } from '@/ui/primitives'
import { isAllowed } from '@/modules/access'
import { adminContext } from '../../context'
import { setAiCap } from './actions'
import { PageTitle } from '../../page-title'

export const metadata: Metadata = { title: 'AI usage' }

const usd = (micros: number) => `$${(micros / 1_000_000).toFixed(2)}`

/** I7: this month's AI use per feature against its cap, with what it cost. */
export default async function AiUsagePage() {
  const { t, aiUsage, store, actor } = await adminContext('settings.manage')
  const [{ period, features }, budget] = await Promise.all([
    aiUsage.report(store.id),
    aiUsage.budget(),
  ])
  const superAdmin = actor !== null && isAllowed(actor, 'plans.manage', store.id)
  const spent = features.reduce((s, f) => s + f.costMicros, 0)
  return (
    <>
      <PageTitle id="ai.usage" />
      <p className="text-sm text-muted">{t('ai.usage.help', { period })}</p>
      <ul className="flex flex-col gap-3">
        {features.map((f) => (
          <li key={f.feature} data-testid={`ai-${f.feature}`}>
            <Card className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="flex-1 font-semibold">{t(`ai.feature.${f.feature}`)}</h2>
                {f.unlocked ? (
                  <Badge tone={f.percent >= 100 ? 'danger' : 'success'}>
                    {t(f.percent >= 100 ? 'ai.usage.full' : 'ai.usage.on')}
                  </Badge>
                ) : (
                  <LockBadge label={t('common.premium')} />
                )}
              </div>
              <p className="text-sm">
                {t(f.feature === 'image' ? 'ai.usage.images' : 'ai.usage.calls', {
                  n: f.units,
                  cap: f.cap,
                })}
              </p>
              <div
                role="progressbar"
                aria-label={t(`ai.feature.${f.feature}`)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={f.percent}
                className="h-2 overflow-hidden rounded-full bg-soft"
              >
                <div
                  className={f.percent >= 80 ? 'h-full bg-danger' : 'h-full bg-button'}
                  style={{ width: `${f.percent}%` }}
                />
              </div>
              <p className="text-xs text-muted">
                {t('ai.usage.tokens', { input: f.inputTokens, output: f.outputTokens })} ·{' '}
                {t('ai.usage.cost', { cost: usd(f.costMicros) })}
              </p>
              {(!f.unlocked || f.percent >= 80) && (
                <Link href="/admin/plan" className="w-fit text-sm font-semibold underline">
                  {t('ai.usage.upgrade')}
                </Link>
              )}
              {superAdmin && (
                <ActionForm
                  action={setAiCap}
                  saved={t('common.saved')}
                  className="flex flex-wrap items-end gap-2"
                >
                  <input type="hidden" name="feature" value={f.feature} />
                  <label className="flex flex-col gap-1 text-sm font-semibold">
                    {t('ai.usage.cap')}
                    <input
                      name="cap"
                      type="number"
                      min={0}
                      defaultValue={f.custom ? f.cap : ''}
                      placeholder={t('ai.usage.default')}
                      className="min-h-11 w-32 rounded-control border border-line bg-surface px-3 font-normal"
                    />
                  </label>
                  <button className="min-h-11 rounded-control border border-line px-3 text-sm font-semibold">
                    {t('common.save')}
                  </button>
                </ActionForm>
              )}
            </Card>
          </li>
        ))}
      </ul>
      <p className="text-sm" data-testid="ai-total">
        {t('ai.usage.total', { cost: usd(spent) })}
      </p>
      {superAdmin && (
        <p className="text-sm text-muted" data-testid="ai-budget">
          {t('ai.usage.budget', { spent: usd(budget.spentMicros), budget: `$${budget.budgetUsd}` })}
        </p>
      )}
    </>
  )
}
