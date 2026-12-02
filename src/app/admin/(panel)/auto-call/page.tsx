import type { Metadata } from 'next'
import { currentSettings } from '@/server/request'
import { ActionForm } from '@/ui/action-form'
import { Badge, Card } from '@/ui/primitives'
import { adminContext } from '../context'
import { Locked } from '../locked'
import { saveAutoCall } from './actions'

export const metadata: Metadata = { title: 'Auto-calling' }

const field = 'min-h-11 rounded-control border border-line bg-surface px-3 font-normal'
const label = 'flex flex-col gap-1 text-sm font-semibold'

/** F10: confirmation calls for new orders, and how they went. */
export default async function AutoCallPage() {
  const [{ t, autoCall, features, store }, { business, version }] = await Promise.all([
    adminContext('settings.manage'),
    currentSettings(),
  ])
  if (!(await features.isOn(store.id, 'autoCall')))
    return <Locked title={t('call.title')} text={t('call.locked')} t={t} />
  const s = business.autoCall
  const calls = await autoCall.recent(store.id)
  return (
    <>
      <h1 className="font-heading text-3xl">{t('call.title')}</h1>
      <p className="text-sm text-muted">{t('call.help')}</p>
      <Card>
        <ActionForm action={saveAutoCall} saved={t('common.saved')}>
          {/* Remounts after each save, so the form's reset shows what was saved. */}
          <div key={version} className="flex flex-col gap-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="on" defaultChecked={s.on} className="size-5" />
              {t('call.on')}
            </label>
            <label className={label}>
              {t('call.script')}
              <textarea
                name="script"
                rows={3}
                maxLength={500}
                defaultValue={s.script}
                placeholder={t('call.defaultScript')}
                className={`${field} py-2`}
              />
            </label>
            <label className={label}>
              {t('call.providerUrl')}
              <input name="providerUrl" type="url" defaultValue={s.providerUrl} className={field} />
            </label>
            <label className={label}>
              {t('call.token')}
              <input
                name="token"
                type="password"
                autoComplete="off"
                placeholder={s.token ? t('call.tokenSaved') : ''}
                className={field}
              />
            </label>
            <button className="min-h-11 w-fit rounded-control bg-button px-4 font-semibold text-button-text">
              {t('common.save')}
            </button>
          </div>
        </ActionForm>
      </Card>
      <Card>
        <h2 className="mb-2 font-heading text-xl">{t('call.recent')}</h2>
        <ul className="peer flex flex-col gap-2 text-sm" data-testid="calls">
          {calls.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-2 border-b border-line pb-2">
              <span className="font-semibold">#{c.orderNo}</span>
              <span>{c.phone}</span>
              <Badge
                tone={
                  c.status === 'confirmed'
                    ? 'success'
                    : c.status === 'calling'
                      ? 'neutral'
                      : 'warning'
                }
              >
                {t(`call.st.${c.status}`)}
              </Badge>
            </li>
          ))}
        </ul>
        <p className="hidden text-sm text-muted peer-empty:block">{t('call.none')}</p>
      </Card>
    </>
  )
}
