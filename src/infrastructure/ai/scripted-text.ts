import type { TextModelPort } from '@/modules/ai'

/** AI_TRANSPORT=log (dev/e2e): predictable "writing" so the owner flows can be tested. */
export const createScriptedText = (): TextModelPort => ({
  async write({ prompt, schema }) {
    const done = {
      model: 'scripted',
      usage: { input: 300, output: 60, cacheRead: 0, cacheWrite: 0 },
    }
    const name = /<product>(.*)<\/product>/.exec(prompt)?.[1] ?? ''
    const text = /<text>([\s\S]*)<\/text>/.exec(prompt)![1]!
    if (text.includes('refuse')) return { ...done, text: '', refused: true }
    // Stands in for the provider being down (an error that is not the owner's to fix).
    if (text.includes('provider down')) throw new Error('scripted provider down')
    if (schema)
      return {
        ...done,
        refused: false,
        text: JSON.stringify({
          title: `${name} | Buy online`,
          description: `Order ${name} with cash on delivery.`,
        }),
      }
    const into = /into natural Bangla/.test(prompt)
      ? '[বাংলা] '
      : /into natural English/.test(prompt)
        ? '[English] '
        : ''
    const out = prompt.startsWith('Write a product description')
      ? `${name} — ${text || 'made with care'}.`
      : into
        ? `${into}${text}`
        : `Fresh take: ${text}`
    return { ...done, refused: false, text: out }
  },
})
