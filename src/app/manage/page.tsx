import { redirect } from 'next/navigation'
import { ManageAuthForm } from '@/components/auth/ManageAuthForm'
import { currentUser } from '@/server/session'

export default async function ManagePage() {
  const user = await currentUser().catch(() => null)

  if (user) redirect('/manage/cms')

  return (
    <div className="flex min-h-screen items-center justify-center bg-tt-bg px-4">
      <ManageAuthForm />
    </div>
  )
}
