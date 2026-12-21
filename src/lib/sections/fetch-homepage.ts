import { CONTACT_FALLBACK, HOMEPAGE_FALLBACK } from '@/lib/homepage-fallback'
import { findPublicSections } from '@/server/content'
import type { PageSection } from '@/types/page-sections'

/** Contenu de secours si la base ne répond pas ou si la page d'accueil n'y est pas. */
export async function fetchHomepageSections(): Promise<PageSection[]> {
  try {
    return (await findPublicSections('homepage')) ?? HOMEPAGE_FALLBACK
  } catch (error) {
    console.error('[fetchHomepageSections] contenu de secours :', error)
    return HOMEPAGE_FALLBACK
  }
}

export async function fetchContactContent(): Promise<PageSection['content']> {
  const sections = await fetchHomepageSections()
  return sections.find((section) => section.type === 'contact')?.content ?? CONTACT_FALLBACK
}
