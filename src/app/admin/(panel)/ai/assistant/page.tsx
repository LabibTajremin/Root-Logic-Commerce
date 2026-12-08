import { voiceNotes } from '@/ui/voice-notes'
import type { Metadata } from 'next'
import { adminContext } from '../../context'
import { Locked } from '../../locked'
import { AssistantPanel } from './assistant-panel'
import { PageTitle } from '../../page-title'

export const metadata: Metadata = { title: 'Do it with AI' }

/** I5: the owner asks in plain words; changes wait for the owner's Confirm. */
export default async function AssistantPage() {
  const { t, features, store } = await adminContext('orders.manage')
  if (!(await features.isOn(store.id, 'aiAdmin')))
    return <Locked title={t('ai.assistant.title')} text={t('ai.assistant.locked')} t={t} />
  return (
    <>
      <PageTitle id="ai.assistant" />
      <p className="text-sm text-muted">{t('ai.assistant.help')}</p>
      <AssistantPanel
        labels={{
          placeholder: t('ai.assistant.placeholder'),
          speechLang: t('ai.speechLang'),
          speak: t('ai.speak'),
          listening: t('ai.listening'),
          notes: voiceNotes(t),
          send: t('chat.send'),
          working: t('ai.write.working'),
          check: t('ai.assistant.check'),
          confirm: t('ai.assistant.confirm'),
          cancel: t('common.cancel'),
          done: t('ai.assistant.done'),
          chips: [
            t('ai.assistant.chipSales'),
            t('ai.assistant.chipStock'),
            t('ai.assistant.chipPending'),
          ],
        }}
      />
    </>
  )
}
