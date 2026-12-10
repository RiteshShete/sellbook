import { Suspense, useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Skeleton } from '../components/ui'
import { useTidyBillImages } from '../features/billing/hooks/useBills'
import { RecoveryEmailBanner } from '../features/auth/RecoveryEmail'
import { TellCustomerHost } from '../features/orders/components/tellCustomer'
import { useOrderAlerts } from '../features/orders/hooks/useOrderAlerts'
import { LimitBanner, LockedWall, useLockedWall } from '../features/plan/components/PlanChrome'
import { useKeepPushFresh } from '../features/push/useKeepPushFresh'
import { loadGsap } from '../lib/lazyGsap'
import { hidesTabBar } from './activeTab'
import { TabBar } from './TabBar'

function PageFallback() {
  return (
    <div
      className="mx-auto flex max-w-2xl lg:max-w-[75vw] flex-col gap-3 p-4"
      role="status"
      aria-label="Loading"
    >
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  )
}

export function AppLayout() {
  const locked = useLockedWall()
  const bar = !hidesTabBar(useLocation().pathname)
  useOrderAlerts() // live alerts and the page-title count (realtime)
  // Once per visit, quietly clear bill pictures past their plan's keep-days.
  const tidy = useTidyBillImages()
  useKeepPushFresh()
  useEffect(() => {
    // Once the first screen is up, fetch the animation chunk quietly (swipe-to-close sheets, rows that slide into place).
    const t = window.setTimeout(() => void loadGsap(), 1500)
    return () => window.clearTimeout(t)
  }, [])
  const tidied = useRef(false)
  useEffect(() => {
    if (tidied.current) return
    tidied.current = true
    tidy.mutate()
  }, [tidy])
  return (
    <div className="flex min-h-dvh min-w-0 flex-col">
      <main
        className={`min-w-0 flex-1 ${bar ? 'pb-[calc(3.5rem+env(safe-area-inset-bottom))]' : ''}`}
      >
        <RecoveryEmailBanner to="/account" />
        <LimitBanner />
        <TellCustomerHost />
        <Suspense fallback={<PageFallback />}>{locked ? <LockedWall /> : <Outlet />}</Suspense>
      </main>
      {bar && <TabBar />}
    </div>
  )
}
