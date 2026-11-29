'use server'

import { backupPermission } from '@/modules/backups'
import { runtime } from '@/server/runtime'
import { act } from '../act'

/** G6: a dump right now (before a big change, say). */
export async function backUpNow() {
  const { config } = await runtime()
  return act(backupPermission(config.storeMode), async ({ backups }) => {
    await backups.run()
  })
}
