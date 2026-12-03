import { DomainError } from '@/modules/shared'
import { PHOTO_MAX_BYTES, VISITOR_DAILY_TRIES, dayOf, tryOnPrompt } from '../domain/try-on'
import type { AiUsage } from './usage'

export type Picture = { data: Buffer; type: string }

export type ImageGenPort = {
  /** One generated picture from the instruction and the two pictures. */
  compose(req: { prompt: string; person: Picture; product: Picture }): Promise<Picture>
}

export type VisitorTriesRepo = {
  /** Atomically takes one try while the visitor's tries that day are below cap. */
  take(storeId: string, visitor: string, day: string, cap: number): Promise<boolean>
  give(storeId: string, visitor: string, day: string): Promise<void>
}

/**
 * I3 try-on. Caps are never exceeded: the visitor's day and the store's month are taken
 * atomically before the provider is called, and given back if it fails. The shopper's
 * photo is cleaned (EXIF and location dropped) and never stored — nothing to delete later.
 */
export const createTryOn = ({
  gen,
  usage,
  visitors,
  productPicture,
  clean,
  costUsd,
  now = () => new Date(),
}: {
  gen: ImageGenPort
  usage: AiUsage
  visitors: VisitorTriesRepo
  productPicture(storeId: string, productId: string): Promise<(Picture & { name: string }) | null>
  /** Re-encodes the photo without its metadata; throws for anything that is not an image. */
  clean(photo: Buffer): Promise<Picture>
  costUsd: number
  now?: () => Date
}) => ({
  async preview(
    storeId: string,
    visitor: string,
    input: { productId: string; photo: Buffer | null; consent: boolean },
  ) {
    if (!input.consent) throw new DomainError('ai.consent')
    if (!input.photo?.length || input.photo.length > PHOTO_MAX_BYTES)
      throw new DomainError('ai.photo')
    const person = await clean(input.photo).catch(() => {
      throw new DomainError('ai.photo')
    })
    const product = await productPicture(storeId, input.productId)
    if (!product) throw new DomainError('ai.no_product_picture')
    const day = dayOf(now())
    if (!(await visitors.take(storeId, visitor, day, VISITOR_DAILY_TRIES)))
      throw new DomainError('ai.visitor_cap')
    let period: string
    try {
      period = await usage.reserve(storeId, 'image')
    } catch (e) {
      await visitors.give(storeId, visitor, day)
      throw e
    }
    let out: Picture
    try {
      out = await gen.compose({ prompt: tryOnPrompt(product.name), person, product })
    } catch (e) {
      await Promise.all([
        usage.refund(storeId, 'image', period),
        visitors.give(storeId, visitor, day),
      ])
      throw e
    }
    await usage.recordImage(storeId, period, costUsd)
    return out
  },
})

export type TryOn = ReturnType<typeof createTryOn>
