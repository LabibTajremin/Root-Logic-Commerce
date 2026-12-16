import type { Metadata } from 'next'
import { currentSettings } from '@/server/request'
import {
  layoutOf,
  presetIds,
  presetLayout,
  resolveSections,
  withAllSections,
} from '@/sections/registry'
import { SortableList } from '@/ui/sortable-list'
import { ActionForm } from '@/ui/action-form'
import { Badge } from '@/ui/primitives'
import { adminContext } from '../context'
import Link from 'next/link'
import {
  previewLayout,
  reorderSections,
  sectionSettings,
  toggleSection,
  undoSwitch,
} from './actions'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Layouts' }

const button = 'min-h-11 rounded-control border border-line px-4 text-sm font-semibold'

export default async function LayoutsPage() {
  const [{ allowed, t, catalog, store }, settings] = await Promise.all([
    adminContext('settings.manage'),
    currentSettings(),
  ])
  if (!allowed) return <p className="text-muted">{t('error.access.denied')}</p>
  const layout = layoutOf(settings.layout)
  const current = layout.preset
  const counts = await catalog.demoCounts(store.id)
  return (
    <>
      <PageTitle id="layouts" />
      <p className="text-sm text-muted">{t('layouts.intro')}</p>
      <section className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5">
        <h2 className="font-heading text-xl">{t('layouts.sections')}</h2>
        <p className="text-sm text-muted">{t('layouts.sectionsHint')}</p>
        <SortableList
          handleLabel={t('common.reorder')}
          onReorder={reorderSections}
          items={withAllSections(layout).map((r) => ({
            id: r.sectionId,
            content: (
              <div
                data-testid={`section-${r.sectionId}`}
                className="flex min-h-14 flex-1 flex-wrap items-center gap-3"
              >
                <span className="flex-1 font-semibold">{t(`sections.${r.sectionId}`)}</span>
                {r.sectionId === 'category-rows' && (
                  <ActionForm action={sectionSettings} className="flex items-center gap-2">
                    <input type="hidden" name="section" value={r.sectionId} />
                    <label className="flex items-center gap-2 text-sm" htmlFor="rows-count">
                      {t('layouts.count')}
                      <input
                        id="rows-count"
                        name="count"
                        type="number"
                        min={2}
                        max={8}
                        defaultValue={(r.settings as { count?: number }).count ?? 4}
                        className="min-h-11 w-16 rounded-control border border-line bg-surface px-2"
                      />
                    </label>
                    <button className={button}>{t('layouts.saveCount')}</button>
                  </ActionForm>
                )}
                <Badge tone={r.enabled ? 'success' : 'accent'}>
                  {t(r.enabled ? 'features.on' : 'features.off')}
                </Badge>
                <ActionForm action={toggleSection}>
                  <input type="hidden" name="section" value={r.sectionId} />
                  <button className={button}>
                    {t(r.enabled ? 'features.turnOff' : 'features.turnOn')}
                  </button>
                </ActionForm>
              </div>
            ),
          }))}
        />
      </section>
      {/* J3: a switch can be undone (except "start fresh"). */}
      <ActionForm action={undoSwitch} className="flex flex-wrap gap-2 empty:hidden">
        {counts.hidden > 0 && (
          <button name="undo" value="restore" className={button}>
            {t('layouts.restoreMine', { n: counts.hidden })}
          </button>
        )}
        {counts.demo > 0 && (
          <button name="undo" value="demo" className={button}>
            {t('layouts.removeDemo', { n: counts.demo })}
          </button>
        )}
      </ActionForm>
      <h2 className="font-heading text-xl">{t('layouts.gallery')}</h2>
      <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {presetIds.map((id) => (
          <li
            key={id}
            data-testid={`layout-${id}`}
            className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4"
          >
            <div className="flex items-center gap-2">
              <h2 className="flex-1 font-heading text-xl">{t(`layouts.preset.${id}`)}</h2>
              {id === current && <Badge tone="success">{t('layouts.current')}</Badge>}
            </div>
            <p className="text-sm text-muted">{t(`layouts.presetBody.${id}`)}</p>
            {/* The "picture": the home page's blocks in order. */}
            <ol className="flex flex-col gap-1 rounded-control bg-bg p-3 text-xs">
              {resolveSections(presetLayout(id).home).map((s) => (
                <li key={s.id} className="rounded-control border border-line px-2 py-1">
                  {t(`sections.${s.id}`)}
                </li>
              ))}
            </ol>
            <div className="flex flex-wrap gap-2">
              <ActionForm action={previewLayout}>
                <input type="hidden" name="preset" value={id} />
                <button className={button}>{t('layouts.preview')}</button>
              </ActionForm>
              {/* J3: switching asks what to do with the products first. */}
              <Link
                href={`/admin/layouts/switch?preset=${id}`}
                className={`${button} inline-flex items-center bg-button text-button-text`}
              >
                {t('layouts.use')}
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
