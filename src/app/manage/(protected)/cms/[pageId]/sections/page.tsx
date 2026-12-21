import Link from 'next/link'
import { notFound } from 'next/navigation'
import { idSchema } from '@/lib/utils/schemas'
import { requireRole } from '@/server/access'
import { findPage, listSections } from '@/server/content'
import { SectionEditor } from './SectionEditor'

interface Props {
  params: Promise<{ pageId: string }>
}

export const dynamic = 'force-dynamic'

export default async function SectionsPage({ params }: Props) {
  const { pageId } = await params
  const actor = await requireRole('editor')
  const page = idSchema.safeParse(pageId).success ? await findPage(actor, pageId) : null
  if (!page) notFound()
  const sections = await listSections(actor, pageId)

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <Link href="/manage/cms" className="text-sm text-[#666666] hover:text-tt-accent">
          ← Pages CMS
        </Link>
        <h1 className="text-2xl font-light text-white">{page.title}</h1>
        <p className="text-xs text-[#666666]">/{page.slug}</p>
      </div>

      <section className="space-y-4">
        <h2 className="text-sm font-medium uppercase tracking-widest text-[#666666]">
          Sections ({sections.length})
        </h2>

        {sections.length === 0 && <p className="text-sm text-[#666666]">Aucune section.</p>}

        <div className="space-y-4">
          {sections.map((section) => (
            <SectionEditor key={section.id} section={section} />
          ))}
        </div>
      </section>
    </div>
  )
}
