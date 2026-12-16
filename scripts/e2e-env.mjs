// Environment for the e2e server (local verify + CI): in-process Postgres, seeded owner.
export const e2eEnv = {
  DATABASE_URL: 'pglite:.e2e/db',
  AUTH_SECRET: 'e2e-secret-e2e-secret-e2e-secret-0123',
  STORE_MODE: 'single',
  BOOTSTRAP_OWNER_EMAIL: 'owner@e2e.test',
  BOOTSTRAP_OWNER_PASSWORD: 'owner-pass-123',
  BOOTSTRAP_OWNER_NAME: 'Rahim',
  BOOTSTRAP_HOSTS: '127.0.0.1',
  BOOTSTRAP_SUPER_EMAIL: 'lab@e2e.test',
  BOOTSTRAP_SUPER_PASSWORD: 'lab-pass-12345',
  NOTIFY_LOG_FILE: '.e2e/notify.log',
  MEDIA_DIR: '.e2e/media',
  MESSAGES_TRANSPORT: 'log',
  COURIER_TRANSPORT: 'log',
  PAYMENT_TRANSPORT: 'log',
  CALL_TRANSPORT: 'log',
  TRACKING_TRANSPORT: 'log',
  AI_TRANSPORT: 'log',
  GEOCODE_TRANSPORT: 'log',
  BACKUP_TRANSPORT: 'log',
  BACKUP_DIR: '.e2e/backups',
  SETTINGS_KEY: 'e2e-settings-key-e2e-settings-key-00',
  CRON_SECRET: 'e2e-cron-secret-0123456789',
}

// A second store for the phone-width settings pass: settings.spec changes store-wide state
// (plan grants, switches, "start fresh") and expects a store it has not run on yet.
export const e2ePhonePort = 3101
export const e2ePhoneEnv = {
  ...e2eEnv,
  DATABASE_URL: 'pglite:.e2e/phone/db',
  NOTIFY_LOG_FILE: '.e2e/phone/notify.log',
  MEDIA_DIR: '.e2e/phone/media',
  BACKUP_DIR: '.e2e/phone/backups',
}
