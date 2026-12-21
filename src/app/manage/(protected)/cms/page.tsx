import Link from 'next/link'
import { requireRole } from '@/server/access'
import { listPages } from '@/server/content'
import { PagesList } from './PagesList'

export const dynamic = 'force-dynamic'

export default async function CmsPage() {
  const pages = await listPages(await requireRole('editor'))

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-light text-white">Pages CMS</h1>
        <Link
          href="/manage/cms/new"
          className="rounded-sm bg-tt-accent px-3 py-1.5 text-sm font-medium text-black hover:opacity-90"
        >
          + Nouvelle page
        </Link>
      </div>

      <PagesList pages={pages} />
    </div>
  )
}
