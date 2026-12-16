import type { Metadata } from 'next'
import Link from 'next/link'
import { Icon, type IconName } from '@/ui/icon'
import { Card } from '@/ui/primitives'
import { isAllowed } from '@/modules/access'
import { EmbedFacade } from '@/app/(storefront)/embed-facade'
import { ActionForm } from '@/ui/action-form'
import { adminContext } from '../context'
import { saveGuide } from './actions'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Help' }

export default async function HelpPage() {
  const { t, guides, actor, store } = await adminContext('orders.manage')
  const videos = await guides.list()
  // J7: Root Logic Lab sets the video guides; everyone watches them.
  const lab = isAllowed(actor!, 'plans.manage', store.id)
  const sections: {
    topic: string
    title: string
    icon: IconName
    links: [string, string][]
  }[] = [
    {
      topic: 'start',
      title: t('help.start'),
      icon: 'box',
      links: [
        [t('dash.step.category'), '/admin/categories'],
        [t('dash.step.product'), '/admin/products/new'],
        [t('dash.step.design'), '/admin/design'],
      ],
    },
    {
      topic: 'orders',
      title: t('help.orders'),
      icon: 'receipt',
      links: [
        [t('nav.orders'), '/admin/orders'],
        [t('nav.stock'), '/admin/stock'],
      ],
    },
    {
      topic: 'design',
      title: t('help.design'),
      icon: 'palette',
      links: [
        [t('nav.design'), '/admin/design'],
        [t('nav.seo'), '/admin/seo'],
      ],
    },
  ]
  return (
    <>
      <PageTitle id="help" />
      <p className="text-sm text-muted">{t('help.intro')}</p>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {sections.map((s) => (
          <Card key={s.title}>
            <h2 className="mb-3 flex items-center gap-2 font-semibold">
              <Icon name={s.icon} className="text-accent-ink" />
              {s.title}
            </h2>
            {videos.has(s.topic) && (
              <div className="mb-3">
                <EmbedFacade
                  embed={videos.get(s.topic)!.embed}
                  label={t('help.watch')}
                  title={s.title}
                />
              </div>
            )}
            <ul>
              {s.links.map(([label, href]) => (
                <li key={href + label}>
                  <Link href={href} className="flex min-h-11 items-center justify-between text-sm">
                    {label}
                    <Icon name="chevronRight" size={16} className="text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
            {lab && (
              <ActionForm
                action={saveGuide}
                saved={t('common.saved')}
                className="mt-3 flex flex-col gap-2 border-t border-line pt-3"
              >
                <input type="hidden" name="topic" value={s.topic} />
                <label className="flex flex-col gap-1 text-sm font-semibold">
                  {t('help.videoUrl')}
                  <input
                    name="url"
                    type="url"
                    defaultValue={videos.get(s.topic)?.url ?? ''}
                    aria-label={`${t('help.videoUrl')}: ${s.title}`}
                    className="min-h-11 rounded-control border border-line bg-surface px-3 font-normal"
                  />
                </label>
                <button className="min-h-11 w-fit rounded-control border border-line px-3 text-sm font-semibold">
                  {t('common.save')}
                </button>
              </ActionForm>
            )}
          </Card>
        ))}
      </div>
      <p className="text-sm text-muted">{t('help.contact')}</p>
    </>
  )
}
