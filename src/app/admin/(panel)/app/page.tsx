import type { Metadata } from 'next'
import { currentSettings } from '@/server/request'
import { ActionForm } from '@/ui/action-form'
import { Card } from '@/ui/primitives'
import { adminContext } from '../context'
import { Locked } from '../locked'
import { savePwa } from './actions'
import { HintedField } from '../field-hint'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Shop app' }

const field = 'min-h-11 rounded-control border border-line bg-surface px-3 font-normal'
const label = 'flex flex-col gap-1 text-sm font-semibold'

/** J6: the shop as an installable app (PWA), and the branded Android app's links. */
export default async function AppPage() {
  const [{ t, features, store }, { business, version }] = await Promise.all([
    adminContext('settings.manage'),
    currentSettings(),
  ])
  if (!(await features.isOn(store.id, 'pwa')))
    return <Locked title={t('pwa.title')} text={t('pwa.locked')} t={t} />
  const p = business.pwa
  return (
    <>
      <PageTitle id="pwa" />
      <p className="text-sm text-muted">{t('pwa.help')}</p>
      <Card>
        <ActionForm action={savePwa} saved={t('common.saved')}>
          {/* Remounts after each save, so the form's reset shows what was saved. */}
          <div key={version} className="flex flex-col gap-3">
            <HintedField
              id="app-shortName"
              help="app.shortName"
              label={t('pwa.shortName')}
              className={label}
            >
              <input
                id="app-shortName"
                name="shortName"
                maxLength={12}
                defaultValue={p.shortName}
                className={field}
              />
            </HintedField>
            <h2 className="font-heading text-xl">{t('pwa.android')}</h2>
            <p className="text-sm text-muted">{t('pwa.androidHelp')}</p>
            <HintedField
              id="app-androidPackage"
              help="app.androidPackage"
              label={t('pwa.package')}
              className={label}
            >
              <input
                id="app-androidPackage"
                name="androidPackage"
                defaultValue={p.androidPackage}
                placeholder="com.myshop.app"
                className={field}
              />
            </HintedField>
            <HintedField
              id="app-androidFingerprints"
              help="app.androidFingerprints"
              label={t('pwa.fingerprints')}
              className={label}
            >
              <textarea
                id="app-androidFingerprints"
                name="androidFingerprints"
                rows={3}
                defaultValue={p.androidFingerprints}
                className={`${field} py-2 font-mono text-xs`}
              />
            </HintedField>
            <button className="min-h-11 w-fit rounded-control bg-button px-4 font-semibold text-button-text">
              {t('common.save')}
            </button>
          </div>
        </ActionForm>
      </Card>
    </>
  )
}
