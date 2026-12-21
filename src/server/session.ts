import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import { cookies } from 'next/headers'
import { cache } from 'react'
import { z } from 'zod'
import { SESSION_COOKIE } from '@/lib/session-cookie'
import type { Role } from './access'
import { query } from './db'
import { hashPassword, verifyPassword } from './passwords'
import { allowAttempt, clearAttempts, clientIp } from './rate-limit'

const SESSION_DAYS = 7
const WINDOW_SECONDS = 15 * 60
const MAX_PER_IP = 10
const MAX_PER_ACCOUNT = 30

const BAD_LOGIN = 'Email ou mot de passe incorrect.'
const TOO_MANY = 'Trop de tentatives. Réessayez dans 15 minutes.'

export const credentialsSchema = z.object({
  email: z.email().transform((value) => value.toLowerCase()),
  password: z.string().min(1).max(200),
})

export type SessionUser = { id: string; email: string; role: Role }

const fingerprint = (token: string) => createHash('sha256').update(token).digest('hex')

// Vérifié quand le compte n'existe pas : la durée de réponse ne révèle pas quels
// e-mails sont connus.
let decoy: Promise<string> | undefined

export async function openSession(input: unknown): Promise<{ error: string } | null> {
  const parsed = credentialsSchema.safeParse(input)
  if (!parsed.success) return { error: BAD_LOGIN }
  const { email, password } = parsed.data

  const ipKey = `login:ip:${await clientIp()}`
  const accountKey = `login:account:${email}`
  if (!(await allowAttempt(ipKey, MAX_PER_IP, WINDOW_SECONDS))) return { error: TOO_MANY }
  if (!(await allowAttempt(accountKey, MAX_PER_ACCOUNT, WINDOW_SECONDS))) return { error: TOO_MANY }

  const [user] = await query<{ id: string; password_hash: string }>(
    'SELECT id, password_hash FROM users WHERE email = $1 AND deleted_at IS NULL',
    [email],
  )
  decoy ??= hashPassword(randomBytes(16).toString('hex'))
  const valid = await verifyPassword(password, user?.password_hash ?? (await decoy))
  if (!user || !valid) return { error: BAD_LOGIN }

  const token = randomBytes(32).toString('base64url')
  await query('DELETE FROM sessions WHERE expires_at < now()')
  await query(
    `INSERT INTO sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, now() + make_interval(days => $3))`,
    [fingerprint(token), user.id, SESSION_DAYS],
  )
  await clearAttempts(ipKey)
  await clearAttempts(accountKey)
  ;(await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  })
  return null
}

export async function closeSession(): Promise<void> {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value
  if (token) await query('DELETE FROM sessions WHERE token_hash = $1', [fingerprint(token)])
  store.delete(SESSION_COOKIE)
}

/** Relu en base à chaque requête : un compte fermé ou un rôle changé compte aussitôt. */
export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value
  if (!token) return null
  const [user] = await query<SessionUser>(
    `SELECT u.id, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND u.deleted_at IS NULL`,
    [fingerprint(token)],
  )
  return user ?? null
})
