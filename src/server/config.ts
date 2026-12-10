import { z } from 'zod'
import { entitlementIds } from '@/modules/plans'
import type { S3Config } from '@/infrastructure/storage/s3-storage'
import type { GDriveConfig } from '@/infrastructure/storage/gdrive-storage'

const GB = 1024 ** 3

const storageDriver = z.enum(['local', 's3', 'gdrive'])

const storeConfigSchema = z.object({
  store: z.object({
    name: z.string().min(1),
    slug: z.string().regex(/^[a-z0-9-]+$/, 'use lowercase letters, numbers and dashes'),
    theme: z.string().min(1).default('minimal'),
    locale: z.enum(['en', 'bn']).default('en'),
    currency: z.literal('BDT').default('BDT'),
  }),
  toggles: z
    .object({ otpEmail: z.boolean().default(false), otpSms: z.boolean().default(false) })
    .prefault({}),
  channels: z
    .object({
      email: z.boolean().default(false),
      sms: z.boolean().default(false),
      whatsapp: z.boolean().default(false),
    })
    .prefault({}),
  storage: z
    .object({
      driver: storageDriver.default('local'),
      quotaBytes: z
        .number()
        .int()
        .positive()
        .default(2 * GB),
      // Promo videos (spec §5.7): 20 MB by default.
      videoMaxBytes: z
        .number()
        .int()
        .positive()
        .default(20 * 1024 ** 2),
      minFreeDiskBytes: z
        .number()
        .int()
        .positive()
        .default(2 * GB),
    })
    .prefault({}),
  entitlements: z.array(z.enum(entitlementIds)).default([]),
  rootLogicLab: z.object({ whatsapp: z.string().min(1) }),
})

const envSchema = z.object({
  DATABASE_URL: z
    .string()
    .regex(/^(postgres(ql)?:\/\/|pglite:)/, 'expected postgres:// or pglite:<dir>'),
  AUTH_SECRET: z.string().min(32),
  HOSTING_PROFILE: z.enum(['vercel', 'vps']).default('vps'),
  STORE_MODE: z.enum(['single', 'multi']).default('single'),
  DEFAULT_STORE_SLUG: z.string().min(1).optional(),
  STORAGE_DRIVER: storageDriver.optional(),
  SETTINGS_KEY: z.string().min(32).optional(),
  // Messages are written here instead of sent (dev/e2e); unset logs them to stdout.
  NOTIFY_LOG_FILE: z.string().min(1).optional(),
  // Local media root (VPS: /var/lib/rlc/media, served by Caddy under /media/*).
  MEDIA_DIR: z.string().min(1).default('.media'),
  // 'log' writes messages to NOTIFY_LOG_FILE (or stdout) instead of sending them (dev/e2e).
  MESSAGES_TRANSPORT: z.enum(['live', 'log']).default('live'),
  // 'log' gives parcels made-up references instead of calling the courier (dev/e2e).
  COURIER_TRANSPORT: z.enum(['live', 'log']).default('live'),
  PAYMENT_TRANSPORT: z.enum(['live', 'log']).default('live'),
  CALL_TRANSPORT: z.enum(['live', 'log']).default('live'),
  // 'log' writes Meta / TikTok server events to NOTIFY_LOG_FILE instead of sending them (dev/e2e).
  TRACKING_TRANSPORT: z.enum(['live', 'log']).default('live'),
  // I7: once every store together has spent this much on AI this month, AI stops (fail closed).
  // 'log' answers with a scripted stand-in instead of calling the model (dev/e2e).
  AI_TRANSPORT: z.enum(['live', 'log']).default('live'),
  // C5: 'log' answers every "Use my location" with a fixed Dhaka street (dev/e2e).
  GEOCODE_TRANSPORT: z.enum(['live', 'log']).default('live'),
  // Spec §14: Opus 5.5 by default; an owner may pick claude-haiku-5-5 for cost.
  AI_CHAT_MODEL: z.string().min(1).default('claude-opus-5-5'),
  // G6: where the nightly database dumps are kept (deploy/backup.sh); 'log' fakes "Back up now".
  BACKUP_DIR: z.string().min(1).default('/var/backups/rlc'),
  BACKUP_TRANSPORT: z.enum(['live', 'log']).default('live'),
  // Demo/override switch: ON unlocks every premium module for every shop on this deploy.
  UNLOCK_ALL_FEATURES: z.enum(['ON', 'OFF']).default('OFF'),
  // I3 try-on pictures (Claude does not make images): Google Gemini's image model.
  GEMINI_API_KEY: z.string().min(1).optional(),
  AI_IMAGE_MODEL: z.string().min(1).default('gemini-2.5-flash-image'),
  // What one try-on picture costs, for the usage page and the global budget.
  AI_IMAGE_COST_USD: z.coerce.number().min(0).default(0.04),
  AI_GLOBAL_MONTHLY_BUDGET_USD: z.coerce.number().min(0).default(50),
  // Bearer token Vercel Cron (or any scheduler) sends to /api/cron/outbox.
  CRON_SECRET: z.string().min(16).optional(),
  // S3-compatible media storage (AWS S3, Cloudflare R2, MinIO) when STORAGE_DRIVER=s3.
  S3_ENDPOINT: z.url().optional(),
  S3_BUCKET: z.string().min(1).optional(),
  S3_REGION: z.string().min(1).default('auto'),
  S3_ACCESS_KEY_ID: z.string().min(1).optional(),
  S3_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  // Google Drive media storage when STORAGE_DRIVER=gdrive: the owner's OAuth client, a refresh
  // token for their account, and the folder that holds the files.
  GDRIVE_CLIENT_ID: z.string().min(1).optional(),
  GDRIVE_CLIENT_SECRET: z.string().min(1).optional(),
  GDRIVE_REFRESH_TOKEN: z.string().min(1).optional(),
  GDRIVE_FOLDER_ID: z.string().min(1).optional(),
})

export type StoreConfigInput = z.input<typeof storeConfigSchema>
export type AppConfig = ReturnType<typeof loadConfig>

export class ConfigError extends Error {
  override name = 'ConfigError'
}

export const defineStoreConfig = (config: StoreConfigInput) => config

const issues = (source: string, error: z.ZodError) =>
  error.issues.map((i) => `  • ${source} ${i.path.join('.')}: ${i.message}`)

// Fail fast at boot with every problem listed, so an owner can fix config in one pass.
export const loadConfig = (env: Record<string, string | undefined>, file: unknown) => {
  const e = envSchema.safeParse(env)
  const f = storeConfigSchema.safeParse(file)
  if (!e.success || !f.success) {
    const lines = [
      ...(e.success ? [] : issues('env', e.error)),
      ...(f.success ? [] : issues('store.config.ts', f.error)),
    ]
    throw new ConfigError(`Invalid configuration:\n${lines.join('\n')}`)
  }
  const storage = { ...f.data.storage, driver: e.data.STORAGE_DRIVER ?? f.data.storage.driver }
  const s3 = {
    endpoint: e.data.S3_ENDPOINT,
    bucket: e.data.S3_BUCKET,
    region: e.data.S3_REGION,
    accessKeyId: e.data.S3_ACCESS_KEY_ID,
    secretAccessKey: e.data.S3_SECRET_ACCESS_KEY,
  }
  const s3Missing = Object.entries(s3).filter(([, v]) => !v)
  if (storage.driver === 's3' && s3Missing.length > 0) {
    throw new ConfigError(
      `STORAGE_DRIVER=s3 needs S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY (missing: ${s3Missing.map(([k]) => k).join(', ')}).`,
    )
  }
  const gdrive = {
    clientId: e.data.GDRIVE_CLIENT_ID,
    clientSecret: e.data.GDRIVE_CLIENT_SECRET,
    refreshToken: e.data.GDRIVE_REFRESH_TOKEN,
    folderId: e.data.GDRIVE_FOLDER_ID,
  }
  const gdriveMissing = Object.entries(gdrive).filter(([, v]) => !v)
  if (storage.driver === 'gdrive' && gdriveMissing.length > 0) {
    throw new ConfigError(
      `STORAGE_DRIVER=gdrive needs GDRIVE_CLIENT_ID, GDRIVE_CLIENT_SECRET, GDRIVE_REFRESH_TOKEN and GDRIVE_FOLDER_ID (missing: ${gdriveMissing.map(([k]) => k).join(', ')}).`,
    )
  }
  if (e.data.HOSTING_PROFILE === 'vercel' && storage.driver === 'local') {
    throw new ConfigError(
      'Local disk storage is not available on Vercel (no persistent disk). Set STORAGE_DRIVER=s3 or gdrive.',
    )
  }
  return {
    databaseUrl: e.data.DATABASE_URL,
    authSecret: e.data.AUTH_SECRET,
    settingsKey: e.data.SETTINGS_KEY,
    notifyLogFile: e.data.NOTIFY_LOG_FILE,
    mediaDir: e.data.MEDIA_DIR,
    // Complete whenever the driver is s3 (checked above).
    s3: s3 as S3Config,
    // Complete whenever the driver is gdrive (checked above).
    gdrive: gdrive as GDriveConfig,
    messagesTransport: e.data.MESSAGES_TRANSPORT,
    courierTransport: e.data.COURIER_TRANSPORT,
    paymentTransport: e.data.PAYMENT_TRANSPORT,
    callTransport: e.data.CALL_TRANSPORT,
    trackingTransport: e.data.TRACKING_TRANSPORT,
    cronSecret: e.data.CRON_SECRET,
    aiBudgetUsd: e.data.AI_GLOBAL_MONTHLY_BUDGET_USD,
    aiTransport: e.data.AI_TRANSPORT,
    geocodeTransport: e.data.GEOCODE_TRANSPORT,
    backupDir: e.data.BACKUP_DIR,
    backupTransport: e.data.BACKUP_TRANSPORT,
    aiChatModel: e.data.AI_CHAT_MODEL,
    geminiApiKey: e.data.GEMINI_API_KEY,
    aiImageModel: e.data.AI_IMAGE_MODEL,
    aiImageCostUsd: e.data.AI_IMAGE_COST_USD,
    hostingProfile: e.data.HOSTING_PROFILE,
    storeMode: e.data.STORE_MODE,
    defaultStoreSlug: e.data.DEFAULT_STORE_SLUG ?? f.data.store.slug,
    store: f.data.store,
    toggles: f.data.toggles,
    channels: f.data.channels,
    storage,
    unlockAll: e.data.UNLOCK_ALL_FEATURES === 'ON',
    entitlements: e.data.UNLOCK_ALL_FEATURES === 'ON' ? [...entitlementIds] : f.data.entitlements,
    rootLogicLab: f.data.rootLogicLab,
  }
}
