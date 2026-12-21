import { requireRole } from '@/server/access'
import { NewPageForm } from './NewPageForm'

export default async function NewCmsPage() {
  await requireRole('editor')
  return <NewPageForm />
}
