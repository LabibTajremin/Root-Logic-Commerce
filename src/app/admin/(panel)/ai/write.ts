import { authorize } from '@/modules/access'
import { isDomainError } from '@/modules/shared'
import { adminContext } from '../context'

export type Written = {
  text?: string
  fields?: { title: string; description: string }
  error?: string
}

/**
 * I6: one writing job for the owner's editors; the answer fills the field, it saves nothing.
 * Each editor calls it through its own server action, so every page bundle runs its copy.
 */
export const writeFor = async (input: Record<string, string>): Promise<Written> => {
  const { copy, store, actor, t } = await adminContext('products.manage')
  try {
    authorize(actor, 'products.manage', store.id)
    return await copy.write(store.id, input)
  } catch (e) {
    if (!isDomainError(e)) console.error('[ai-write]', e)
    return { error: t(isDomainError(e) ? `error.${e.code}` : 'error.unexpected') }
  }
}
