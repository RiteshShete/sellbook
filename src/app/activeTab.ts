export type TabId = 'today' | 'orders' | 'money' | 'products'

/**
 * Which bottom-bar tab a screen belongs to; null = none (the centre "+" screen, account pages, ...).
 * Order screens (list, one order, edit, history) all sit under Orders, except "New order" which the "+" opens.
 */
export function activeTab(pathname: string): TabId | null {
  if (pathname === '/') return 'today'
  if (pathname === '/orders/new') return null
  if (pathname === '/orders' || pathname.startsWith('/orders/')) return 'orders'
  if (pathname.startsWith('/analytics')) return 'money'
  if (pathname.startsWith('/catalog')) return 'products'
  return null
}
