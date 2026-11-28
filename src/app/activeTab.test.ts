import { describe, expect, it } from 'vitest'
import { activeTab } from './activeTab'

describe('activeTab', () => {
  it('puts the main screens under their tab', () => {
    expect(activeTab('/')).toBe('today')
    expect(activeTab('/analytics')).toBe('money')
    expect(activeTab('/catalog')).toBe('products')
    expect(activeTab('/catalog/categories')).toBe('products')
    expect(activeTab('/catalog/00000000-0000-4000-8000-000000000102')).toBe('products')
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
