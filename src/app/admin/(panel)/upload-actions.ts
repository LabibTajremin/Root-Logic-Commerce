'use server'

import { authorize } from '@/modules/access'
import { adminContext } from './context'

/** One part of a video too large for a single request (see `stageVideos`). */
export async function stageUpload(form: FormData) {
  const { actor, media, store } = await adminContext('settings.manage')
  authorize(actor, 'settings.manage', store.id)
  const part = form.get('part') as File
  await media.stage(
    store.id,
    String(form.get('id')),
    Number(form.get('index')),
    new Uint8Array(await part.arrayBuffer()),
  )
}
