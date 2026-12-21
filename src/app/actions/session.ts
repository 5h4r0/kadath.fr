'use server'

import { closeSession, openSession } from '@/server/session'

/** Actions ouvertes à tous : la première vérifie le mot de passe elle-même. */
export async function signIn(input: unknown): Promise<{ error: string } | null> {
  try {
    return await openSession(input)
  } catch (error) {
    console.error('[signIn]', error)
    return { error: 'Connexion impossible pour le moment.' }
  }
}

export async function signOut(): Promise<void> {
  await closeSession()
}
