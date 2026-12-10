import type { Media } from '@/modules/media'

/**
 * Puts each video sent ahead in parts (`staged:<id>:<parts>:<type>`) back into the form as
 * the File the action reads, so actions don't care how it arrived.
 */
export const unstage = async (form: FormData, media: Media, storeId: string) => {
  const out = new FormData()
  for (const [k, v] of form) {
    if (typeof v === 'string' && v.startsWith('staged:')) {
      const [, id, parts, type] = v.split(':')
      out.append(k, new File([await media.unstage(storeId, id!, Number(parts))], k, { type }))
    } else out.append(k, v)
  }
  return out
}
