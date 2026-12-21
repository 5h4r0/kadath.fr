import { randomBytes } from 'node:crypto'
import type { Role } from '@/server/access'
import { query } from '@/server/db'
import { hashPassword } from '@/server/passwords'
import { openSession } from '@/server/session'
import { jar, requestHeaders } from './next'

export const PASSWORD = 'un-mot-de-passe-de-test'

/** Vide la session, puis se connecte pour de vrai avec un compte du rôle demandé. */
export async function become(role: Role | null) {
  jar.clear()
  if (!role) return
  const email = `${role}-${randomBytes(4).toString('hex')}@test.fr`
  await query('INSERT INTO users (email, role, password_hash) VALUES ($1, $2, $3)', [
    email,
    role,
    await hashPassword(PASSWORD),
  ])
  requestHeaders.set('x-real-ip', email)
  const failure = await openSession({ email, password: PASSWORD })
  if (failure) throw new Error(failure.error)
  return email
}

/** Résultat d'une action : sa valeur, ou l'adresse où elle redirige. */
export async function outcome(action: () => Promise<unknown>): Promise<unknown> {
  try {
    return await action()
  } catch (error) {
    if (error instanceof Error && 'to' in error) return `→ ${error.to}`
    throw error
  }
}
