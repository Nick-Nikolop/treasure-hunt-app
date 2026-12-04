import "server-only"
import { pool } from "@/lib/db"
import { ensureAnalyticsStorage } from "@/lib/analytics-storage"

/**
 * Admins never count in analytics, journeys or source logs.
 * - Ingestion drops every event / source hit from an admin session, and from any device an admin ever used
 *   (remembered in `analytics_admin_device`, so signed-out admin browsing is skipped too).
 * - Once per process, older admin rows are moved out of the analytics tables into `analytics_admin_archive`
 *   (kept as jsonb, so nothing is lost if it ever needs to come back).
 */

// Same address as BOOTSTRAP_SUPERADMIN_EMAIL in lib/admin.ts (not imported: lib/admin pulls in auth, which imports journey → here).
const BOOTSTRAP_SUPERADMIN_EMAIL = "nick_nikol@hotmail.gr"
const ADMIN_IDS = `select id from "user" where role = 'superadmin' or lower(email) = '${BOOTSTRAP_SUPERADMIN_EMAIL}'`

const PURGE = `DO $$
BEGIN
  INSERT INTO analytics_admin_device ("anonId")
    SELECT "anonId" FROM visitor WHERE "userId" IN (${ADMIN_IDS}) AND "anonId" IS NOT NULL
    UNION SELECT "anonId" FROM analytics_event WHERE "userId" IN (${ADMIN_IDS}) AND "anonId" IS NOT NULL
    UNION SELECT "anonId" FROM source_hit WHERE "userId" IN (${ADMIN_IDS}) AND "anonId" IS NOT NULL
  ON CONFLICT DO NOTHING;

  WITH gone AS (
    DELETE FROM source_hit WHERE "userId" IN (${ADMIN_IDS}) OR "anonId" IN (SELECT "anonId" FROM analytics_admin_device)
    RETURNING *
  ) INSERT INTO analytics_admin_archive (tbl, row) SELECT 'source_hit', to_jsonb(gone) FROM gone;

  WITH gone AS (
    DELETE FROM visitor_touch WHERE "userId" IN (${ADMIN_IDS}) OR "anonId" IN (SELECT "anonId" FROM analytics_admin_device)
    RETURNING *
  ) INSERT INTO analytics_admin_archive (tbl, row) SELECT 'visitor_touch', to_jsonb(gone) FROM gone;

  WITH gone AS (
    DELETE FROM analytics_event WHERE "userId" IN (${ADMIN_IDS}) OR "anonId" IN (SELECT "anonId" FROM analytics_admin_device)
    RETURNING *
  ) INSERT INTO analytics_admin_archive (tbl, row) SELECT 'analytics_event', to_jsonb(gone) FROM gone;

  WITH gone AS (
    DELETE FROM visitor WHERE "userId" IN (${ADMIN_IDS}) OR "anonId" IN (SELECT "anonId" FROM analytics_admin_device)
    RETURNING *
  ) INSERT INTO analytics_admin_archive (tbl, row) SELECT 'visitor', to_jsonb(gone) FROM gone;
END $$`

let purged: Promise<void> | null = null

/** Moves admin rows out of the analytics tables. Runs in the background once per process. */
export function purgeAdminAnalytics(): void {
  if (purged) return
  purged = ensureAnalyticsStorage()
    .then(() => pool.query(PURGE))
    .then(() => undefined)
    .catch((err) => {
      console.error("[analytics] admin purge failed:", (err as Error)?.message)
      purged = null
    })
}

const adminCache = new Map<string, { admin: boolean; at: number }>()
const CACHE_MS = 5 * 60 * 1000

export async function isAdminUser(userId: string | null): Promise<boolean> {
  if (!userId) return false
  const hit = adminCache.get(userId)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.admin
  try {
    const { rows } = await pool.query(`SELECT 1 FROM (${ADMIN_IDS}) a WHERE a.id = $1`, [userId])
    const admin = rows.length > 0
    adminCache.set(userId, { admin, at: Date.now() })
    return admin
  } catch {
    return false
  }
}

/** Remembers the devices an admin is using, so their signed-out visits are skipped as well. */
export async function rememberAdminDevices(anonIds: (string | null | undefined)[]): Promise<void> {
  const ids = [...new Set(anonIds.filter((a): a is string => typeof a === "string" && a.length > 0))].map((a) => a.slice(0, 64))
  if (ids.length === 0) return
  await pool
    .query(`INSERT INTO analytics_admin_device ("anonId") SELECT unnest($1::text[]) ON CONFLICT DO NOTHING`, [ids])
    .catch(() => {})
}

/** The subset of these devices that belong to an admin. */
export async function adminDevices(anonIds: (string | null | undefined)[]): Promise<Set<string>> {
  const ids = [...new Set(anonIds.filter((a): a is string => typeof a === "string" && a.length > 0))]
  if (ids.length === 0) return new Set()
  try {
    const { rows } = await pool.query<{ anonId: string }>(
      `SELECT "anonId" FROM analytics_admin_device WHERE "anonId" = ANY($1::text[])
       UNION SELECT "anonId" FROM visitor WHERE "anonId" = ANY($1::text[]) AND "userId" IN (${ADMIN_IDS})`,
      [ids],
    )
    return new Set(rows.map((r) => r.anonId))
  } catch {
    return new Set()
  }
}
