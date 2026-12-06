import { describe, expect, it } from 'vitest'
import { createGuides } from '@/modules/guides'
import { createGuidesRepo } from '@/infrastructure/db/repositories/guides-repo'
import { createContainer } from '@/server/container'
import { createTestDb } from '../fixtures/db'
import { testConfig } from '../fixtures/store'

describe('video guides (J7)', () => {
  it('sets, replaces and clears one YouTube video per help topic', async () => {
    const db = await createTestDb()
    const g = createGuides({ repo: createGuidesRepo(db) })
    await expect(g.set('nope', 'https://youtu.be/dQw4w9WgXcQ')).rejects.toThrow('guide.topic')
    await expect(g.set('start', 'https://facebook.com/x/videos/1')).rejects.toThrow('guide.youtube')
    await expect(g.set('start', 'not a link')).rejects.toThrow('guide.youtube')
    await g.set('start', 'https://youtu.be/dQw4w9WgXcQ')
    await g.set('start', ' https://www.youtube.com/watch?v=aqz-KE-bpKQ ')
    await g.set('orders', 'https://youtu.be/dQw4w9WgXcQ')
    const all = await g.list()
    expect(all.get('start')).toMatchObject({
      url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
      embed: { provider: 'youtube', id: 'aqz-KE-bpKQ' },
    })
    await g.set('orders', '  ')
    expect([...(await g.list()).keys()]).toEqual(['start'])
    const c = createContainer({
      config: testConfig(),
      db,
      onEventError: (e) => {
        throw e
      },
    })
    expect((await c.guides.list()).size).toBe(1)
  })
})
