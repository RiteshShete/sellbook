import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SuccessAnimation } from './SuccessAnimation'

vi.mock('lottie-web/build/player/lottie_light', () => {
  throw new Error('offline')
})
afterEach(cleanup)

describe('SuccessAnimation', () => {
  it('is announced as a picture, and a still tick takes over when the player cannot load', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(<SuccessAnimation label="Order placed" />)
    expect(screen.getByRole('img', { name: 'Order placed' })).toBeTruthy()
    await vi.waitFor(() => expect(document.querySelector('.bg-success')).not.toBeNull())
    expect(screen.getByRole('img', { name: 'Order placed' })).toBeTruthy()
  })
})
