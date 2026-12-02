import { describe, expect, it } from 'vitest'
import { activeTab, hidesTabBar } from './activeTab'

describe('activeTab', () => {
  it('puts the main screens under their tab', () => {
    expect(activeTab('/')).toBe('today')
    expect(activeTab('/analytics')).toBe('money')
    expect(activeTab('/catalog')).toBe('shop')
    expect(activeTab('/catalog/categories')).toBe('shop')
    expect(activeTab('/catalog/00000000-0000-4000-8000-000000000102')).toBe('shop')
  })

  it('keeps every order screen under Orders', () => {
    expect(activeTab('/orders')).toBe('orders')
    expect(activeTab('/orders/abc')).toBe('orders')
    expect(activeTab('/orders/abc/edit')).toBe('orders')
    expect(activeTab('/orders/abc/history')).toBe('orders')
  })

  it('highlights nothing on "New order" (the + button opens it) or on account pages', () => {
    expect(activeTab('/orders/new')).toBeNull()
    expect(activeTab('/more')).toBeNull()
    expect(activeTab('/settings')).toBeNull()
    expect(activeTab('/plan')).toBeNull()
  })
})

describe('hidesTabBar', () => {
  it('hides the bar on the account pages but not on the tabs or Settings', () => {
    for (const p of ['/plan', '/account', '/trash', '/activity', '/activity/order/abc', '/more/help']) {
      expect(hidesTabBar(p), p).toBe(true)
    }
    for (const p of ['/', '/orders', '/analytics', '/catalog', '/settings', '/more', '/orders/new']) {
      expect(hidesTabBar(p), p).toBe(false)
    }
  })
})
