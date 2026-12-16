import type { Metadata } from 'next'
import { ActionForm } from '@/ui/action-form'
import { Badge, Card } from '@/ui/primitives'
import { adminContext } from '../../context'
import { Locked } from '../../locked'
import { addKnowledge, removeKnowledge, toggleKnowledge } from './actions'
import { HintedField } from '../../field-hint'
import { PageTitle } from '../../page-title'

export const metadata: Metadata = { title: 'AI knowledge' }

const field = 'min-h-11 rounded-control border border-line bg-surface px-3 font-normal'
const small = 'min-h-11 rounded-control border border-line px-3 text-sm font-semibold'

/** I1 "AI → Knowledge": the shop documents the chat answers from. */
export default async function KnowledgeAdmin() {
  const { t, features, knowledge, store } = await adminContext('settings.manage')
  if (!(await features.isOn(store.id, 'aiChat')))
    return <Locked title={t('ai.knowledge.title')} text={t('ai.knowledge.locked')} t={t} />
  const { docs, used, max } = await knowledge.list(store.id)
  const percent = Math.round((used / max) * 100)
  return (
    <>
      <PageTitle id="ai.knowledge" />
      <p className="text-sm text-muted">{t('ai.knowledge.help')}</p>
      <Card className="flex flex-col gap-2">
        <p className="text-sm">{t('ai.knowledge.size', { used, max })}</p>
        <div
          role="progressbar"
          aria-label={t('ai.knowledge.title')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
          className="h-2 overflow-hidden rounded-full bg-soft"
        >
          <div className="h-full bg-button" style={{ width: `${percent}%` }} />
        </div>
      </Card>
      {docs.length === 0 ? (
        <Card>
          <p className="text-muted">{t('ai.knowledge.empty')}</p>
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {docs.map((d) => (
            <li key={d.id} data-testid={`doc-${d.title}`}>
              <Card className="flex flex-wrap items-center gap-3">
                <span className="flex-1">
                  <span className="block font-semibold">{d.title}</span>
                  <span className="text-xs text-muted">
                    {t('ai.knowledge.tokens', { n: d.tokens })}
                  </span>
                </span>
                <Badge tone={d.enabled ? 'success' : 'neutral'}>
                  {t(d.enabled ? 'ai.knowledge.used' : 'ai.knowledge.notUsed')}
                </Badge>
                <ActionForm action={toggleKnowledge} saved={t('common.saved')}>
                  <input type="hidden" name="id" value={d.id} />
                  <button name="on" value={d.enabled ? '0' : '1'} className={small}>
                    {t(d.enabled ? 'features.turnOff' : 'features.turnOn')}
                  </button>
                </ActionForm>
                <ActionForm action={removeKnowledge} saved={t('common.saved')}>
                  <input type="hidden" name="id" value={d.id} />
                  <button className={small}>{t('common.remove')}</button>
                </ActionForm>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <Card>
        <ActionForm action={addKnowledge} saved={t('common.saved')} className="flex flex-col gap-3">
          <h2 className="font-heading text-xl">{t('ai.knowledge.add')}</h2>
          <HintedField
            id="knowledge-title"
            help="knowledge.title"
            label={t('ai.knowledge.docTitle')}
          >
            <input id="knowledge-title" name="title" required maxLength={80} className={field} />
          </HintedField>
          <HintedField id="knowledge-text" help="knowledge.text" label={t('ai.knowledge.text')}>
            <textarea
              id="knowledge-text"
              name="text"
              rows={6}
              maxLength={max}
              className={`${field} py-2`}
            />
          </HintedField>
          <HintedField id="knowledge-file" help="knowledge.file" label={t('ai.knowledge.file')}>
            <input
              id="knowledge-file"
              name="file"
              type="file"
              accept=".txt,.md,text/plain,text/markdown"
            />
          </HintedField>
          <button className="min-h-11 w-fit rounded-control bg-button px-4 font-semibold text-button-text">
            {t('ai.knowledge.save')}
          </button>
        </ActionForm>
      </Card>
    </>
  )
}
