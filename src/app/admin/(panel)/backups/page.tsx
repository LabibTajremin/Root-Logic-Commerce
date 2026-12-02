import type { Metadata } from 'next'
import { backupPermission } from '@/modules/backups'
import { runtime } from '@/server/runtime'
import { ActionForm } from '@/ui/action-form'
import { Card } from '@/ui/primitives'
import { adminContext } from '../context'
import { backUpNow } from './actions'
import { PageTitle } from '../page-title'

export const metadata: Metadata = { title: 'Backups' }

const size = (bytes: number) => `${(bytes / 1024 ** 2).toFixed(1)} MB`

/** G6: nightly database dumps (VPS), downloads and "Back up now"; on Vercel, the provider's. */
export default async function BackupsPage() {
  const { config } = await runtime()
  const { t, backups } = await adminContext(backupPermission(config.storeMode))
  const list = await backups.list()
  return (
    <>
      <PageTitle id="backups" />
      <p className="text-sm text-muted">{t('backups.help')}</p>
      <Card className="flex flex-col gap-3">
        <ActionForm action={backUpNow} saved={t('backups.done')}>
          <button className="min-h-11 rounded-control bg-button px-4 font-semibold text-button-text">
            {t('backups.now')}
          </button>
        </ActionForm>
        <p className="text-sm text-muted">{t('backups.vercel')}</p>
      </Card>
      <ul className="flex flex-col gap-2 text-sm" data-testid="backups">
        {list.map((b) => (
          <li
            key={b.name}
            className="flex flex-wrap items-center gap-3 rounded-card border border-line bg-surface p-3"
          >
            <span className="flex-1">
              <strong>{b.name}</strong>
              <span className="block text-muted">
                {b.createdAt.toISOString().slice(0, 16).replace('T', ' ')} · {size(b.bytes)}
              </span>
            </span>
            <a
              href={`/admin/backups/download?name=${encodeURIComponent(b.name)}`}
              download
              className="font-semibold underline"
            >
              {t('backups.download')}
            </a>
          </li>
        ))}
      </ul>
    </>
  )
}
