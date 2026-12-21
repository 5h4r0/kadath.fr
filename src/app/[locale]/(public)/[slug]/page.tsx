import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { tiptapToHtml } from '@/lib/tiptap/tiptapToHtml'
import { findPublicPage } from '@/server/content'

interface Props {
  params: Promise<{ locale: string; slug: string }>
}

// Une seule lecture pour les métadonnées et la page.
const fetchPage = cache(findPublicPage)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const page = await fetchPage(slug)
  if (!page) return { title: 'Page introuvable' }
  return {
    title: page.title,
    description: page.meta_description ?? page.resume ?? undefined,
    robots: page.robots,
  }
}

export default async function CmsPublicPage({ params }: Props) {
  const { slug } = await params
  const page = await fetchPage(slug)
  if (!page) notFound()

  return (
    <main className="bg-tt-bg min-h-screen font-grotesk text-white">
      <div className="mx-auto max-w-3xl px-6 py-24">
        <h1 className="mb-6 text-3xl font-light text-white">{page.title}</h1>
        {page.resume && <p className="mb-10 text-lg font-light text-[#aaaaaa]">{page.resume}</p>}
        {typeof page.sections === 'object' && page.sections !== null && (
          <div
            className="prose prose-invert prose-sm max-w-none"
            // biome-ignore lint/security/noDangerouslySetInnerHtml: texte échappé et balises choisies par tiptapToHtml
            dangerouslySetInnerHTML={{ __html: tiptapToHtml(page.sections) }}
          />
        )}
      </div>
    </main>
  )
}
