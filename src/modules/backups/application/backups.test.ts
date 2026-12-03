import { describe, expect, it } from 'vitest'
import { backupPermission, createBackups } from './backups'

const at = (d: string) => new Date(d)

describe('backups (G6)', () => {
  it('lists newest first and reads only dump names', async () => {
    const files = new Map([['rlc-2026-11-27.dump.gz', new Uint8Array([1])]])
    const b = createBackups({
      port: {
        list: async () => [
          { name: 'rlc-2026-11-26.dump.gz', bytes: 1, createdAt: at('2026-11-26') },
          { name: 'rlc-2026-11-27.dump.gz', bytes: 1, createdAt: at('2026-11-27') },
        ],
        read: async (n) => files.get(n) ?? null,
        run: async () => 'rlc-now.dump.gz',
      },
    })
    expect((await b.list()).map((x) => x.name)).toEqual([
      'rlc-2026-11-27.dump.gz',
      'rlc-2026-11-26.dump.gz',
    ])
    expect(await b.read('rlc-2026-11-27.dump.gz')).toEqual(new Uint8Array([1]))
    for (const bad of [
      '../etc/passwd',
      'rlc-x.dump.gz/../../a',
      'other.gz',
      'rlc-2026-11-26.dump.gz',
    ])
      await expect(b.read(bad)).rejects.toThrow('backup.not_found')
    expect(await b.run()).toBe('rlc-now.dump.gz')
  })

  it('keeps whole-database dumps to Root Logic Lab when many stores share it', () => {
    expect(backupPermission('single')).toBe('settings.manage')
    expect(backupPermission('multi')).toBe('plans.manage')
  })
})
