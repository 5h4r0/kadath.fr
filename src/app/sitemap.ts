import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site-url'
import { listSitemapPages } from '@/server/content'

// Lu en base à chaque demande : à la construction, il n'y a pas de base.
export const dynamic = 'force-dynamic'

const locales = ['fr', 'en'] as const

const staticRoutes = [
  { path: '', changeFrequency: 'weekly' as const, priority: 1 },
  { path: '/contact', changeFrequency: 'monthly' as const, priority: 0.7 },
].flatMap(({ path, ...route }) =>
  locales.map((locale) => ({ url: `${SITE_URL}/${locale}${path}`, ...route })),
)

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages = await listSitemapPages().catch((error: unknown) => {
    console.error('[sitemap]', error)
    return []
  })
  return [
    ...staticRoutes,
    ...pages.map((page) => ({
      url: `${SITE_URL}/${page.lang}/${page.slug}`,
      lastModified: page.updated_at,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ]
}
