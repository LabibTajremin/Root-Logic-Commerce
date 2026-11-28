import { describe, expect, it } from 'vitest'
import { createScriptedImage } from './scripted-image'

const pic = (s: string) => ({ data: Buffer.from(s), type: 'image/webp' })

describe('scripted try-on stand-in (AI_TRANSPORT=log)', () => {
  it('returns the product picture, or fails on request', async () => {
    const gen = createScriptedImage()
    expect(
      await gen.compose({ prompt: 'Kurta', person: pic('me'), product: pic('kurta') }),
    ).toEqual(pic('kurta'))
    await expect(
      gen.compose({ prompt: 'provider down', person: pic('me'), product: pic('x') }),
    ).rejects.toThrow()
  })
})
