import 'server-only'
import { redirect } from 'next/navigation'
import { currentUser } from './session'

// Remplace les règles RLS de Supabase. Toute lecture ou écriture du back-office
// demande un `Actor`, que seul `requireRole` fabrique : l'oublier ne compile pas.
//
//                                            public        editor   admin
//   pages, sections, liens du footer         publié        tout     tout
//   clients, projets, factures               rien          rien     tout
//   messages de contact                      envoi         rien     en base
//   comptes, sessions                        rien          rien     script

export type Role = 'editor' | 'admin'
const RANK: Record<Role, number> = { editor: 1, admin: 2 }

declare const checked: unique symbol
export type Actor<R extends Role = Role> = {
  id: string
  email: string
  role: Role
  readonly [checked]: R | 'admin'
}

export const hasRole = (role: Role, minimum: Role): boolean => RANK[role] >= RANK[minimum]

/** À appeler au début de chaque page et de chaque action du back-office. */
export async function requireRole<R extends Role>(minimum: R): Promise<Actor<R>> {
  const user = await currentUser()
  if (!user) redirect('/manage')
  if (!hasRole(user.role, minimum)) redirect('/manage/cms')
  return user as Actor<R>
}
