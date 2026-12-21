import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { signIn, signOut } from '@/app/actions/session'
import { SESSION_COOKIE } from '@/lib/session-cookie'
import { requireRole } from '@/server/access'
import { query } from '@/server/db'
import { hashPassword, verifyPassword } from '@/server/passwords'
import { currentUser } from '@/server/session'
import { become, outcome, PASSWORD } from './helpers'
import { jar, requestHeaders } from './next'

beforeEach(async () => {
  jar.clear()
  requestHeaders.set('x-real-ip', '192.0.2.1')
  await query('DELETE FROM rate_limits')
})
afterEach(() => vi.unstubAllEnvs())

describe('session', () => {
  it('pose un cookie httpOnly, sameSite strict, et secure en production', async () => {
    await become('admin')
    expect(jar.get(SESSION_COOKIE)?.options).toMatchObject({
      httpOnly: true,
      sameSite: 'strict',
      secure: false,
      path: '/',
    })
    vi.stubEnv('NODE_ENV', 'production')
    await become('admin')
    expect(jar.get(SESSION_COOKIE)?.options).toMatchObject({ httpOnly: true, secure: true })
  })

  it("ne garde en base que l'empreinte du jeton", async () => {
    await become('admin')
    const token = jar.get(SESSION_COOKIE)?.value ?? ''
    expect(token.length).toBeGreaterThan(40)
    const rows = await query('SELECT token_hash FROM sessions')
    expect(JSON.stringify(rows)).not.toContain(token)
  })

  it('reconnaît le compte, puis plus rien après déconnexion, même avec l’ancien cookie', async () => {
    const email = await become('editor')
    expect(await currentUser()).toMatchObject({ email, role: 'editor' })
    const old = jar.get(SESSION_COOKIE)
    await signOut()
    expect(jar.has(SESSION_COOKIE)).toBe(false)
    if (old) jar.set(SESSION_COOKIE, old)
    expect(await currentUser()).toBeNull()
  })

  it('refuse un jeton inventé, une session expirée et un compte fermé', async () => {
    jar.set(SESSION_COOKIE, { value: 'inventé', options: {} })
    expect(await currentUser()).toBeNull()

    const email = await become('admin')
    await query("UPDATE sessions SET expires_at = now() - interval '1 second'")
    expect(await currentUser()).toBeNull()

    await query("UPDATE sessions SET expires_at = now() + interval '1 day'")
    expect(await currentUser()).toMatchObject({ email })
    await query('UPDATE users SET deleted_at = now() WHERE email = $1', [email])
    expect(await currentUser()).toBeNull()
    expect(await outcome(() => requireRole('editor'))).toBe('→ /manage')
  })

  it('applique aussitôt un changement de rôle', async () => {
    const email = await become('admin')
    await query("UPDATE users SET role = 'editor' WHERE email = $1", [email])
    expect(await outcome(() => requireRole('admin'))).toBe('→ /manage/cms')
  })
})

describe('connexion', () => {
  it('donne la même réponse pour un compte inconnu et un mauvais mot de passe', async () => {
    const email = await become('admin')
    jar.clear()
    const wrong = await signIn({ email, password: 'faux' })
    expect(wrong).toEqual({ error: 'Email ou mot de passe incorrect.' })
    expect(await signIn({ email: 'personne@test.fr', password: 'faux' })).toEqual(wrong)
    expect(await signIn({ email: { $ne: 1 }, password: [] })).toEqual(wrong)
    expect(jar.size).toBe(0)
  })

  it('accepte un e-mail écrit en majuscules', async () => {
    const email = await become('admin')
    jar.clear()
    expect(await signIn({ email: email?.toUpperCase(), password: PASSWORD })).toBeNull()
  })

  it('bloque après 10 échecs, même avec le bon mot de passe ensuite', async () => {
    const email = await become('admin')
    requestHeaders.set('x-real-ip', '192.0.2.7')
    for (let i = 0; i < 10; i++) await signIn({ email, password: 'faux' })
    // X-Forwarded-For vient du visiteur : il ne doit pas remettre le compteur à zéro.
    requestHeaders.set('x-forwarded-for', '203.0.113.9')
    expect(await signIn({ email, password: PASSWORD })).toMatchObject({
      error: expect.stringContaining('Trop de tentatives'),
    })
  })

  it('bloque un compte attaqué depuis beaucoup d’adresses', async () => {
    const email = await become('admin')
    for (let i = 0; i < 30; i++) {
      requestHeaders.set('x-real-ip', `198.51.100.${i}`)
      await signIn({ email, password: 'faux' })
    }
    requestHeaders.set('x-real-ip', '198.51.100.99')
    expect(await signIn({ email, password: PASSWORD })).toMatchObject({
      error: expect.stringContaining('Trop de tentatives'),
    })
  })
})

it('hache les mots de passe avec un sel, et refuse une empreinte illisible', async () => {
  const [one, two] = await Promise.all([hashPassword('secret'), hashPassword('secret')])
  expect(one).not.toBe(two)
  expect(await verifyPassword('secret', one)).toBe(true)
  expect(await verifyPassword('Secret', one)).toBe(false)
  expect(await verifyPassword('secret', 'n’importe quoi')).toBe(false)
})
