import type { MetadataRoute } from 'next'
import { SITE_URL } from '@/lib/site-url'

const protectedPaths = ['/.env', '/.git', '/api/', '/manage/']

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: ['AhrefsBot', 'SemrushBot', 'MJ12bot', 'DotBot', 'PetalBot'],
        disallow: '/',
      },
      {
        userAgent: '*',
        allow: '/',
        disallow: protectedPaths,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
