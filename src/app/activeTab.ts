/** Account pages opened from the profile menu: inner pages with a back button and no bottom bar (Settings keeps it for now). */
const NO_TAB_BAR = ['/plan', '/account', '/trash', '/activity', '/more/help']

export function hidesTabBar(pathname: string): boolean {
  return NO_TAB_BAR.some((p) => pathname === p || pathname.startsWith(`${p}/`))
}

export type TabId = 'today' | 'orders' | 'money' | 'shop'

/**
 * Which bottom-bar tab a screen belongs to; null = none (the centre "+" screen, account pages, ...).
 * Order screens (list, one order, edit, history) all sit under Orders, except "New order" which the "+" opens.
 */
export function activeTab(pathname: string): TabId | null {
  if (pathname === '/') return 'today'
  if (pathname === '/orders/new') return null
  if (pathname === '/orders' || pathname.startsWith('/orders/')) return 'orders'
  if (pathname.startsWith('/analytics')) return 'money'
  if (pathname.startsWith('/catalog')) return 'shop'
  return null
}
