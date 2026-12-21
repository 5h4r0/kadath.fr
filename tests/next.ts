import { vi } from 'vitest'

// Next fournit cookies, en-têtes et redirections : remplacés ici par des versions
// que les tests peuvent lire. Le reste (actions, session, base) est le vrai code.
type CookieOptions = Record<string, unknown>
export const jar = new Map<string, { value: string; options: CookieOptions }>()
export const requestHeaders = new Map<string, string>()

export class Redirect extends Error {
  constructor(readonly to: string) {
    super(`redirection vers ${to}`)
  }
}

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => jar.get(name),
    set: (name: string, value: string, options: CookieOptions) => jar.set(name, { value, options }),
    delete: (name: string) => jar.delete(name),
  }),
  headers: async () => ({ get: (name: string) => requestHeaders.get(name) ?? null }),
}))
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Redirect(to)
  },
  notFound: () => {
    throw new Error('notFound')
  },
}))
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }))
