import {
  CalendarCheck,
  ChartBar,
  ClipboardText,
  House,
  ListChecks,
  Storefront,
  type Icon,
} from '@phosphor-icons/react'
import { Plus } from 'lucide-react'
import { NavLink, useLocation } from 'react-router-dom'
import { useCanWrite } from '../features/plan/hooks/usePlan'
import { useNeedsAction } from '../features/orders/hooks/useCustomerOrders'
import { useOrders } from '../features/orders/hooks/useOrders'
import { activeTab, type TabId } from './activeTab'

interface Tab {
  id: TabId
  to: string
  label: string
  Icon: Icon
  /** Figma: the selected tab can use another glyph (and size). */
  ActiveIcon?: Icon
  activeSize?: number
  count?: number
}

/** Today shows what needs a look (customer orders first, else new ones); Orders shows how many are ready to hand over. */
function useTabs(): Tab[] {
  const fresh = useOrders('new', '')
  const ready = useOrders('ready', '')
  const needs = useNeedsAction()
  const waiting = needs.data?.length ?? 0
  return [
    { id: 'today', to: '/', label: 'Today', Icon: House, ActiveIcon: CalendarCheck, activeSize: 24, count: waiting > 0 ? waiting : fresh.data?.length },
    { id: 'orders', to: '/orders', label: 'Orders', Icon: ClipboardText, ActiveIcon: ListChecks, count: ready.data?.length },
    { id: 'money', to: '/analytics', label: 'Money', Icon: ChartBar },
    { id: 'shop', to: '/catalog', label: 'Shop', Icon: Storefront },
  ]
}

function TabGlyph({ tab, active }: { tab: Tab; active: boolean }) {
  const Glyph = active ? (tab.ActiveIcon ?? tab.Icon) : tab.Icon
  return <Glyph size={active ? (tab.activeSize ?? 20) : 20} weight={active ? 'fill' : 'regular'} aria-hidden />
}

/** The centre "New order" button, raised above the bar. An ended plan cannot take orders, so it is not offered then. */
function NewOrderTab() {
  return (
    <li className="flex min-w-0 flex-1 items-center justify-center">
      <NavLink
        to="/orders/new"
        aria-label="New order"
        className="flex h-14 w-14 -translate-y-3 items-center justify-center rounded-full bg-lime text-text shadow-lg active:bg-lime-active"
      >
        <Plus className="h-7 w-7" aria-hidden />
      </NavLink>
    </li>
  )
}

export function TabBar() {
  const { pathname } = useLocation()
  const tabs = useTabs()
  const canWrite = useCanWrite()
  const current = activeTab(pathname)
  // The + sits in the middle: after the first two tabs.
  const items = tabs.map((t) => {
    const active = t.id === current
    return (
      <li key={t.id} className="min-w-0 flex-1">
        <NavLink
          to={t.to}
          aria-current={active ? 'page' : undefined}
          className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium ${active ? 'text-text' : 'text-muted'}`}
        >
          {/* Active tab: the filled icon in ink (Today: the 24px calendar, Orders: the checklist); inactive: the regular outline in muted. */}
          <span className="relative flex h-5 w-5 items-center justify-center">
            <TabGlyph tab={t} active={active} />
            {t.count ? (
              <span
                className="absolute top-[-3px] left-1/2 flex h-4 min-w-4 items-center justify-center rounded-full bg-teal px-1 text-[11px] leading-none font-semibold text-on-accent tabular-nums"
                aria-label={`${t.count} waiting`}
              >
                {t.count > 99 ? '99+' : t.count}
              </span>
            ) : null}
          </span>
          <span className="max-w-full truncate px-1 leading-[19.2px]">{t.label}</span>
        </NavLink>
      </li>
    )
  })
  if (canWrite) items.splice(2, 0, <NewOrderTab key="new-order" />)

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 print:hidden border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto flex max-w-2xl lg:max-w-[75vw]">{items}</ul>
    </nav>
  )
}
