import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { createLocalBackups } from './local-backups'

describe('local backups folder (G6)', () => {
  it('makes, lists and reads dumps; a missing folder lists nothing', async () => {
    const dir = join(mkdtempSync(join(tmpdir(), 'rlc-b-')), 'dumps')
    const b = createLocalBackups({
      dir,
      databaseUrl: 'postgres://x',
      mode: 'log',
      now: () => new Date('2026-11-28T09:30:00Z'),
    })
    expect(await b.list()).toEqual([])
    const name = await b.run()
    expect(name).toBe('rlc-2026-11-28-09-30-manual.dump.gz')
    const [entry] = await b.list()
    expect(entry).toMatchObject({ name, bytes: expect.any(Number) })
    expect(gunzipSync((await b.read(name))!).toString()).toContain('placeholder dump')
    expect(await b.read('rlc-missing.dump.gz')).toBeNull()
  })

  it('runs pg_dump for real, and fails when it cannot', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'rlc-b-'))
    // `echo` stands in for pg_dump: what it prints is the dump.
    const echoed = createLocalBackups({
      dir,
      databaseUrl: 'postgres://x',
      mode: 'live',
      pgDump: 'echo',
    })
    const name = await echoed.run()
    expect(gunzipSync((await echoed.read(name))!).toString()).toBe(
      '--format=custom --dbname=postgres://x\n',
    )
    const b = createLocalBackups({
      dir,
      databaseUrl: 'postgres://nobody@127.0.0.1:9/none',
      mode: 'live',
    })
    await expect(b.run()).rejects.toThrow()
  }, 30_000)
})
