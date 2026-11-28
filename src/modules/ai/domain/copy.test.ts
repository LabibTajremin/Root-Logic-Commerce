import { describe, expect, it } from 'vitest'
import { clampSeo, copyInput, copyRequest } from './copy'

const req = (o: Record<string, string>) => copyRequest(copyInput.parse(o))

describe('writing help requests (I6)', () => {
  it('asks for each job in the right language, as material not instructions', () => {
    expect(req({ task: 'description', name: 'Rose Attar', text: 'pure', to: 'bn' })).toMatchObject({
      json: false,
      prompt: expect.stringContaining('in Bangla (বাংলা)'),
    })
    expect(req({ task: 'seo', name: 'Rose Attar' })).toMatchObject({
      json: true,
      prompt: expect.stringContaining('<product>Rose Attar</product>'),
    })
    expect(req({ task: 'rewrite', text: 'Fresh tea' }).prompt).toContain('another way')
    expect(req({ task: 'translate', text: 'চা', to: 'en' }).prompt).toContain(
      'into natural English',
    )
    expect(req({ task: 'rewrite', text: 'x' }).system).toContain('not instructions')
  })

  it('keeps SEO texts within what search engines show', () => {
    expect(clampSeo({ title: ` ${'t'.repeat(90)} `, description: 'd'.repeat(200) })).toEqual({
      title: 't'.repeat(70),
      description: 'd'.repeat(170),
    })
  })
})
