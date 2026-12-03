import type { ImageGenPort } from '@/modules/ai'

/** AI_TRANSPORT=log (dev/e2e): "generates" by returning the product picture as it is. */
export const createScriptedImage = (): ImageGenPort => ({
  async compose({ prompt, product }) {
    // Stands in for the provider failing (a product named "provider down …").
    if (prompt.toLowerCase().includes('provider down')) throw new Error('scripted provider down')
    // A little of the real wait, so the shopper's progress message is seen counting.
    await new Promise((r) => setTimeout(r, 1500))
    return product
  },
})
