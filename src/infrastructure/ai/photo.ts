import sharp from 'sharp'
import type { Picture } from '@/modules/ai'

/**
 * I3: the shopper's photo as a plain JPEG — turned upright, at most 1024 px, and with no
 * metadata (sharp writes none unless asked), so location and camera details never leave.
 */
export const cleanPhoto = async (photo: Buffer): Promise<Picture> => ({
  data: await sharp(photo)
    .rotate()
    .resize(1024, 1024, { fit: 'inside' })
    .jpeg({ quality: 85 })
    .toBuffer(),
  type: 'image/jpeg',
})
