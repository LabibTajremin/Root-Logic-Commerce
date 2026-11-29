import { backupPermission } from '@/modules/backups'
import { runtime } from '@/server/runtime'
import { adminContext } from '../../context'

/** G6: one dump file (only names the nightly job and "Back up now" write). */
export const GET = async (req: Request) => {
  const { config } = await runtime()
  const { allowed, backups } = await adminContext(backupPermission(config.storeMode))
  if (!allowed) return new Response(null, { status: 403 })
  const name = new URL(req.url).searchParams.get('name') ?? ''
  const data = await backups.read(name).catch(() => null)
  if (!data) return new Response(null, { status: 404 })
  return new Response(new Uint8Array(data), {
    headers: {
      'Content-Type': 'application/gzip',
      'Content-Disposition': `attachment; filename="${name}"`,
    },
  })
}
