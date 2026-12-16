import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import * as schema from '@/infrastructure/db/schema'

// postgres-js (production) throws on a raw JS Date bound in a `sql` template; PGlite accepts it.
// Rejecting it here makes every integration test catch that production-only crash.
const rejectDates = (params: unknown[] | undefined) => {
  if (params?.some((p) => p instanceof Date))
    throw new TypeError('Raw Date bound in sql — pass toISOString() with ::timestamptz')
}

const guard = <T extends { query: PGlite['query'] }>(client: T): T => {
  const query = client.query.bind(client)
  client.query = ((text: string, params?: unknown[], opts?: never) => {
    rejectDates(params)
    return query(text, params, opts)
  }) as T['query']
  return client
}

// Real Postgres (WASM) per test file — no Docker; migrations are the same ones production runs.
export const createTestDb = async () => {
  const client = guard(new PGlite())
  const transaction = client.transaction.bind(client)
  client.transaction = ((fn) => transaction((tx) => fn(guard(tx)))) as PGlite['transaction']
  const db = drizzle({ client, schema, casing: 'snake_case' })
  await migrate(db, { migrationsFolder: 'src/infrastructure/db/migrations' })
  return db
}
