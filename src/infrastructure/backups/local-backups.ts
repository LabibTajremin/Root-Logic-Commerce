import { execFile } from 'node:child_process'
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { gzip } from 'node:zlib'
import type { BackupPort } from '@/modules/backups'

const run = promisify(execFile)
const zip = promisify(gzip)

/**
 * G6 on a VPS: dumps live in `dir` (deploy/backup.sh writes the nightly ones there).
 * "Back up now" runs pg_dump against DATABASE_URL; mode 'log' (dev/e2e) writes a small
 * placeholder instead, so tests need no pg_dump matching the server's version.
 */
export const createLocalBackups = ({
  dir,
  databaseUrl,
  mode,
  pgDump = 'pg_dump',
  now = () => new Date(),
}: {
  dir: string
  databaseUrl: string
  mode: 'live' | 'log'
  /** The pg_dump to run (a path, when the server's version needs its own). */
  pgDump?: string
  now?: () => Date
}): BackupPort => ({
  async list() {
    const names = (await readdir(dir).catch(() => [])).filter((n) => /^rlc-.*\.dump\.gz$/.test(n))
    return Promise.all(
      names.map(async (name) => {
        const s = await stat(join(dir, name))
        return { name, bytes: s.size, createdAt: s.mtime }
      }),
    )
  },
  read: (name) => readFile(join(dir, name)).catch(() => null),
  async run() {
    await mkdir(dir, { recursive: true })
    const name = `rlc-${now().toISOString().slice(0, 16).replace(/[T:]/g, '-')}-manual.dump.gz`
    const dump =
      mode === 'log'
        ? Buffer.from(`placeholder dump ${name}`)
        : (
            await run(pgDump, ['--format=custom', `--dbname=${databaseUrl}`], {
              encoding: 'buffer',
              maxBuffer: 1024 ** 3,
            })
          ).stdout
    await writeFile(join(dir, name), await zip(dump))
    return name
  },
})
