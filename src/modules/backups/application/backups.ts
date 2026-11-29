import { DomainError } from '@/modules/shared'

export type Backup = { name: string; bytes: number; createdAt: Date }

export type BackupPort = {
  list(): Promise<Backup[]>
  /** The file's bytes, or null when it is not there. */
  read(name: string): Promise<Uint8Array | null>
  /** Writes a new dump now and returns its name. */
  run(): Promise<string>
}

// Only the dump files the nightly job and "Back up now" write — never another path.
const NAME = /^rlc-[0-9A-Za-z-]+\.dump\.gz$/

/** G6: the nightly database dumps, downloads and an on-demand backup. */
export const createBackups = ({ port }: { port: BackupPort }) => ({
  list: async () =>
    (await port.list()).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()),
  async read(name: string) {
    if (!NAME.test(name)) throw new DomainError('backup.not_found')
    const data = await port.read(name)
    if (!data) throw new DomainError('backup.not_found')
    return data
  },
  run: () => port.run(),
})

export type Backups = ReturnType<typeof createBackups>

/** One dump holds every store: with many stores only SUPER_ADMIN may see it. */
export const backupPermission = (storeMode: 'single' | 'multi') =>
  storeMode === 'multi' ? ('plans.manage' as const) : ('settings.manage' as const)
