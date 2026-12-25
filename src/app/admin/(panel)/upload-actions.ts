'use server'

import { authorize } from '@/modules/access'
import { isDomainError } from '@/modules/shared'
import type { ActionState } from './act'
import { adminContext } from './context'

/**
 * One part of a file too large for a single request (see `stageLarge`). Staff add product
 * photos too, so this needs only their permission; the form's own action checks the rest.
 */
export async function stageUpload(form: FormData): Promise<ActionState> {
  const { actor, media, store, t } = await adminContext('products.manage')
  try {
    authorize(actor, 'products.manage', store.id)
    const part = form.get('part') as File
    await media.stage(
      store.id,
      String(form.get('id')),
      Number(form.get('index')),
      new Uint8Array(await part.arrayBuffer()),
    )
    return { ok: true }
  } catch (e) {
    if (!isDomainError(e)) console.error('[stage upload]', e)
    return { error: t(isDomainError(e) ? `error.${e.code}` : 'error.unexpected') }
  }
}
