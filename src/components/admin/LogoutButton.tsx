'use client'

import { LogOut } from 'lucide-react'
import { signOut } from '@/app/actions/session'

export function LogoutButton() {
  async function handleLogout() {
    await signOut()
    window.location.href = '/manage'
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-sm text-[#cccccc] transition-colors hover:text-red-400"
    >
      <LogOut size={16} />
      Se déconnecter
    </button>
  )
}
