import { lazy, Suspense, useState } from 'react'
import { useAuth } from '../auth/useAuth'

const ProfileDrawer = lazy(() => import('./ProfileDrawer').then((m) => ({ default: m.ProfileDrawer })))

/** The round button at the top right of the main screens: opens the account menu (plan, settings, trash, sign out...). */
export function ProfileMenu() {
  const [open, setOpen] = useState(false)
  const { session } = useAuth()
  const letter = (session?.user.email ?? '?').charAt(0).toUpperCase()

  return (
    <>
      <button
        type="button"
        aria-label="Account menu"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border-strong bg-surface-2 text-base font-semibold text-text active:bg-surface-strong"
      >
        {letter}
      </button>
      {open && (
        <Suspense fallback={null}>
          <ProfileDrawer onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  )
}
