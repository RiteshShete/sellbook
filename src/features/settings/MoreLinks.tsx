import {
  ClockCounterClockwise,
  CrownSimple,
  FileText,
  GearSix,
  Question,
  ShieldCheck,
  Storefront,
  Trash,
  UserCircleGear,
  Wrench,
  type Icon,
} from '@phosphor-icons/react'
import { useMutation } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui'
import { useIsAdmin } from '../admin/useAdmin'
import { useMyContext } from '../auth/myContext'
import { useAuth } from '../auth/useAuth'

const LINKS: { to: string; label: string; Icon: Icon }[] = [
  { to: '/plan', label: 'Manage Plans', Icon: CrownSimple },
  { to: '/account', label: 'Account & security', Icon: UserCircleGear },
  { to: '/settings', label: 'Settings', Icon: GearSix },
  { to: '/trash', label: 'Trash', Icon: Trash },
  { to: '/activity', label: 'Activity', Icon: ClockCounterClockwise },
  { to: '/more/help', label: 'Help', Icon: Question },
  { to: '/terms', label: 'Terms', Icon: FileText },
  { to: '/privacy', label: 'Privacy', Icon: ShieldCheck },
]

/** The account and set-up links, one list for the More page and the profile menu (Figma 822:751). */
export function MoreLinks({ onNavigate }: { onNavigate?: () => void }) {
  // Only the platform admin has this link (and the server only answers them).
  const isAdmin = useIsAdmin().data
  // An account with no online shop yet is offered the set-up screen (it needs an invite code).
  const noShop = useMyContext().data?.is_owner === false
  const links = [
    ...LINKS,
    ...(noShop ? [{ to: '/create-shop', label: 'Set up your online shop', Icon: Storefront }] : []),
    ...(isAdmin ? [{ to: '/admin', label: 'Admin', Icon: Wrench }] : []),
  ]
  return (
    <ul className="overflow-hidden rounded-2xl border-[1.5px] border-border bg-surface">
      {links.map((l) => (
        <li key={l.to} className="border-b-[1.5px] border-border last:border-b-0">
          <Link to={l.to} onClick={onNavigate} className="flex min-h-14 items-center gap-4 px-4 font-semibold">
            <l.Icon size={24} className="shrink-0 text-muted" aria-hidden />
            {l.label}
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Who is signed in, Sign out, and the app version. */
export function AccountFooter() {
  const { session, signOut } = useAuth()
  const logout = useMutation({ mutationFn: signOut })
  return (
    <>
      <div className="mt-6 flex flex-col gap-2">
        {session?.user.email && <p className="truncate text-center text-sm text-muted">Signed in as {session.user.email}</p>}
        <Button variant="cancel" block disabled={logout.isPending} onClick={() => logout.mutate()}>
          {logout.isPending ? 'Signing out…' : 'Sign out'}
        </Button>
      </div>
      <p className="mt-6 text-center text-xs text-muted">Version {__APP_VERSION__}</p>
    </>
  )
}
