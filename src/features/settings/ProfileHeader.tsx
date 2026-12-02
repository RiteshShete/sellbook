import { PlanPill } from '../../components/ui'
import { useAuth } from '../auth/useAuth'
import { usePlan } from '../plan/hooks/usePlan'
import { memberLabel } from '../plan/schemas'
import { catalogImageUrl } from '../shop/api/shopApi'
import { useShop } from '../shop/hooks/useShop'
import { useSettings } from './hooks/useSettings'

/** Shop logo in a green ring, the shop name, and the plan label: top of the account menu and the Account page. */
export function ProfileHeader({ showEmail = false }: { showEmail?: boolean }) {
  const { client, session } = useAuth()
  const shop = useShop().data
  const name = useSettings().data?.shop_name.trim() || session?.user.email || 'Your shop'
  const plan = usePlan().data
  const who = session?.user.email || (session?.user.phone ? `+${session.user.phone.replace(/^\+/, '')}` : '')
  return (
    <div className="flex items-center gap-4">
      <div className="grid size-[91px] shrink-0 place-items-center overflow-hidden rounded-full border-2 border-member-ring bg-surface-2">
        {shop?.logo_path ? (
          <img src={catalogImageUrl(client, shop.logo_path)} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="font-display text-3xl" aria-hidden>
            {name.charAt(0).toUpperCase()}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
        <p className="font-display text-[28px] leading-tight break-words">{name}</p>
        {showEmail && who && <p className="max-w-full truncate text-sm text-muted">Signed in as {who}</p>}
        {plan && <PlanPill>{memberLabel(plan)}</PlanPill>}
      </div>
    </div>
  )
}
