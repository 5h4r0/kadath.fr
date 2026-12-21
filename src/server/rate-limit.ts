import 'server-only'
import { headers } from 'next/headers'
import { query } from './db'

/** Compte un essai ; `false` si la limite est dépassée. Atomique en base. */
export async function allowAttempt(key: string, max: number, windowSeconds: number) {
  await query("DELETE FROM rate_limits WHERE reset_at < now() - interval '1 day'")
  const [row] = await query<{ count: number }>(
    `INSERT INTO rate_limits AS r (key, count, reset_at)
     VALUES ($1, 1, now() + make_interval(secs => $2))
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN r.reset_at < now() THEN 1 ELSE r.count + 1 END,
       reset_at = CASE WHEN r.reset_at < now()
         THEN now() + make_interval(secs => $2) ELSE r.reset_at END
     RETURNING count`,
    [key, windowSeconds],
  )
  return (row?.count ?? 1) <= max
}

export const clearAttempts = (key: string) => query('DELETE FROM rate_limits WHERE key = $1', [key])

/**
 * Adresse du visiteur, écrite par Caddy dans X-Real-IP. X-Forwarded-For ne convient
 * pas : le visiteur peut l'inventer, et contourner ainsi les limites.
 */
export const clientIp = async () => (await headers()).get('x-real-ip') ?? 'unknown'
