import { useProducts } from '../catalog/hooks/useCatalog'
import { useAuthUser } from '../auth/RecoveryEmail'
import { usePlan } from '../plan/hooks/usePlan'
import { useSettings } from '../settings/hooks/useSettings'
import { useShop } from '../shop/hooks/useShop'
import { onboardingSteps, progress, type OnboardingStep } from './steps'

/** The owner's set-up progress, or null while anything it needs is still loading (or the owner has no shop yet). */
export function useOnboarding():
  ({ steps: OnboardingStep[]; slug: string } & ReturnType<typeof progress>) | null {
  const shop = useShop()
  const settings = useSettings()
  const products = useProducts()
  const user = useAuthUser()
  const plan = usePlan()
  if (!shop.data || !settings.data || !products.data || !user.data) return null
  const steps = onboardingSteps({
    shop: shop.data,
    settings: settings.data,
    products: products.data,
    recoveryEmailVerified: user.data.verified,
    planStatus: plan.data?.status ?? null,
    ordersUsed: plan.data?.usage.orders ?? 0,
  })
  return { steps, slug: shop.data.slug, ...progress(steps) }
}
