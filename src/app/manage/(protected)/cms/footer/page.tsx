import { FooterLinksEditor } from '@/components/manage/FooterLinksEditor'
import { requireRole } from '@/server/access'
import { listAllFooterLinks, listPages } from '@/server/content'

export default async function FooterLinksPage() {
  const actor = await requireRole('editor')
  const [links, pages] = await Promise.all([listAllFooterLinks(actor), listPages(actor)])

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-xl font-semibold text-white">Footer — liens</h1>
      <FooterLinksEditor links={links} pages={pages} />
    </div>
  )
}
