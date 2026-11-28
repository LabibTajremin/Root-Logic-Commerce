import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { cleanPhoto } from './photo'

describe('try-on photo cleaning (I3)', () => {
  it('turns the photo upright, shrinks it and drops its metadata', async () => {
    const shot = await sharp({
      create: { width: 3000, height: 2000, channels: 3, background: '#888' },
    })
      .jpeg()
      .withMetadata({ orientation: 6, exif: { IFD0: { Copyright: 'camera owner' } } })
      .toBuffer()
    expect((await sharp(shot).metadata()).exif).toBeDefined()
    const out = await cleanPhoto(shot)
    const meta = await sharp(out.data).metadata()
    expect(out.type).toBe('image/jpeg')
    expect(meta.exif).toBeUndefined()
    // Orientation 6 = rotated: upright it is taller than wide, within 1024 px.
    expect([meta.width, meta.height]).toEqual([683, 1024])
  })

  it('refuses what is not a picture', async () => {
    await expect(cleanPhoto(Buffer.from('not an image'))).rejects.toThrow()
  })
})
