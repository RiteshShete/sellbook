import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Tip } from './Tip'

const plan = vi.hoisted(() => ({ orders: 0 as number | undefined }))
vi.mock('../plan/hooks/usePlan', () => ({
  usePlan: () => ({
    data: plan.orders === undefined ? undefined : { usage: { orders: plan.orders } },
  }),
}))

describe('Tip', () => {
  beforeEach(() => {
    localStorage.clear()
    plan.orders = 0
  })

  it('shows for a new owner and stays hidden once dismissed', () => {
    const { unmount } = render(<Tip id="orders" text="tip.orders" />)
    expect(screen.getByText(/New, Ready, Delivered/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }))
    expect(screen.queryByText(/New, Ready, Delivered/)).toBeNull()
    unmount()
    render(<Tip id="orders" text="tip.orders" />)
    expect(screen.queryByText(/New, Ready, Delivered/)).toBeNull()
  })

  it('does not show while the plan is loading or after the first few orders', () => {
    plan.orders = undefined
    const { unmount } = render(<Tip id="a" text="tip.orders" />)
    expect(screen.queryByText(/New, Ready, Delivered/)).toBeNull()
    unmount()
    plan.orders = 3
    render(<Tip id="b" text="tip.orders" />)
    expect(screen.queryByText(/New, Ready, Delivered/)).toBeNull()
  })
})
