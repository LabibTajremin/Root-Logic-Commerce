import { sql } from 'drizzle-orm'

// postgres-js cannot bind a raw Date inside a `sql` template, so send ISO text cast to timestamptz.
export const ts = (d: Date) => sql`${d.toISOString()}::timestamptz`
