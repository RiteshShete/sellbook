import { lazy, Suspense } from 'react'
import { Link } from 'react-router-dom'
import { ErrorState, Skeleton } from '../../components/ui'
import { useAuthUser } from '../auth/RecoveryEmail'
import { useProducts } from '../catalog/hooks/useCatalog'
import { usePlan } from '../plan/hooks/usePlan'
import { useSettings } from '../settings/hooks/useSettings'
import { PublishPanel } from './components/PublishPanel'
import { SetupChecklist } from './components/SetupChecklist'
import { ShareCard } from './components/ShareCard'
import { ShopProfileForm } from './components/ShopProfileForm'
import { ThemeForm } from './components/ThemeForm'
import { useShop } from './hooks/useShop'

// Below the fold and rarely opened: loaded on demand, so the catalogue page stays inside its size budget.
const OnlinePaymentsCard = lazy(() => import('../gateway/components/OnlinePaymentsCard').then((m) => ({ default: m.OnlinePaymentsCard })))

/** Shop > Online shop: the set-up checklist, whether the shop is live, its link, and how it looks to customers. */
export function OnlineShopBody() {
  const shop = useShop()
  const settings = useSettings()
  const products = useProducts()
  const user = useAuthUser()
  const plan = usePlan()

  // The checklist needs four more reads. Wait for them (a failed read just leaves the checklist out), so it never
  // appears late above the Publish switch and pushes it down while it is being tapped.
  const needsChecklist = shop.data != null && !shop.data.ever_published
  const waiting = needsChecklist && (settings.isPending || products.isPending || user.isPending)

  return shop.isPending || waiting ? (
    <div className="flex flex-col gap-3" role="status" aria-label="Loading">
      <Skeleton className="h-64 w-full" />
      <Skeleton className="h-32 w-full" />
    </div>
  ) : shop.isError ? (
    <ErrorState error={shop.error} onRetry={() => void shop.refetch()} />
  ) : shop.data === null ? (
    <div className="flex flex-col gap-3">
      <p>You have not set up your online shop yet. You need an invite code.</p>
      <Link to="/create-shop" className="font-medium underline underline-offset-4">
        Set up your online shop
      </Link>
    </div>
  ) : (
    <div className="flex flex-col gap-4">
      {needsChecklist && settings.data && products.data && user.data && (
        <SetupChecklist
          input={{
            shop: shop.data,
            settings: settings.data,
            products: products.data,
            recoveryEmailVerified: user.data.verified,
            planStatus: plan.data?.status ?? null,
          }}
        />
      )}
      <PublishPanel shop={shop.data} />
      <ShareCard shop={shop.data} />
      <Suspense fallback={<Skeleton className="h-40 w-full" />}>
        <OnlinePaymentsCard />
      </Suspense>
      {/* key: a fresh form after every save, so it always shows what the server holds */}
      {/* Two different keys: siblings that share a key can be drawn twice after a refresh. */}
      <ShopProfileForm key={`profile-${shop.dataUpdatedAt}`} shop={shop.data} />
      <ThemeForm key={`look-${shop.dataUpdatedAt}`} shop={shop.data} />
      <Link to="/pricing" className="min-h-11 font-medium underline underline-offset-4">
        Prices, offers and delivery
      </Link>
    </div>
  )
}
