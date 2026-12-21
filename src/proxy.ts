import { type NextRequest, NextResponse } from 'next/server'
import createIntlMiddleware from 'next-intl/middleware'
import { SESSION_COOKIE } from '@/lib/session-cookie'

const intlMiddleware = createIntlMiddleware({ locales: ['fr', 'en'], defaultLocale: 'fr' })

// Le backoffice n'a qu'une adresse : /manage, sans préfixe de langue.
const MANAGE_PATH = /^\/(?:(fr|en)\/)?manage(\/.*)?$/

/**
 * Aiguillage seulement. Le cookie n'est pas vérifié ici : les droits se contrôlent
 * dans `requireRole`, au début de chaque page et de chaque action.
 */
export function proxy(request: NextRequest) {
  const match = request.nextUrl.pathname.match(MANAGE_PATH)
  if (!match) return intlMiddleware(request)

  const [, locale, rest = ''] = match
  const target = request.nextUrl.clone()
  if (locale) {
    target.pathname = `/manage${rest}`
    return NextResponse.redirect(target, 301)
  }
  // La racine porte le formulaire de connexion.
  if (rest !== '' && rest !== '/' && !request.cookies.has(SESSION_COOKIE)) {
    target.pathname = '/manage'
    target.search = ''
    return NextResponse.redirect(target)
  }
  return NextResponse.next()
}

export const config = {
  matcher: ['/((?!_next|opengraph-image|.*\\..*).*)'],
}
