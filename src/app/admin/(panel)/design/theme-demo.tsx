import { ActionForm } from '@/ui/action-form'
import { Button, Card } from '@/ui/primitives'
import { addThemeDemo, removeThemeDemo } from './demo-actions'

const field = 'min-h-11 rounded-control border border-line bg-surface px-3 text-base'

/** One click fills the shop with a theme's sample products and photos, to see the theme as meant. */
export const ThemeDemo = ({
  themes,
  current,
  demoCount,
  t,
}: {
  /** Only themes that ship sample products: [id, name]. */
  themes: [string, string][]
  current: string
  demoCount: number
  t: (k: string, v?: Record<string, string | number>) => string
}) => (
  <Card className="flex flex-col gap-3">
    <h2 className="font-semibold">{t('design.demoTitle')}</h2>
    <p className="text-sm text-muted">{t('design.demoHint')}</p>
    <ActionForm
      action={addThemeDemo}
      saved={t('design.demoAdded')}
      className="flex flex-wrap items-end gap-3"
    >
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        {t('design.demoTheme')}
        {/* A current theme with no samples is not listed, so the first one is picked. */}
        <select name="theme" defaultValue={current} className={field}>
          {themes.map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <Button type="submit" icon="plus">
        {t('design.demoAdd')}
      </Button>
    </ActionForm>
    {demoCount > 0 && (
      <ActionForm
        action={removeThemeDemo}
        saved={t('design.demoRemoved')}
        className="flex flex-wrap items-center gap-3"
      >
        <p className="text-sm" data-testid="demo-count">
          {t('design.demoCount', { n: demoCount })}
        </p>
        <Button type="submit" variant="secondary" icon="x">
          {t('design.demoRemove')}
        </Button>
      </ActionForm>
    )}
  </Card>
)
