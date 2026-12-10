import { describe, expect, it } from 'vitest'
import { backdropOpacity, shouldDismiss } from './sheetDrag'

describe('shouldDismiss', () => {
  it('springs back for a small, slow pull', () => {
    expect(shouldDismiss(40, 400, 0.1)).toBe(false)
    expect(shouldDismiss(99, 400, 0)).toBe(false)
  })
  it('closes once pulled past a quarter of the height', () => {
    expect(shouldDismiss(100, 400, 0)).toBe(true)
    expect(shouldDismiss(300, 400, 0)).toBe(true)
  })
  it('closes on a fast downward flick even after a short pull, but not on a tiny twitch', () => {
    expect(shouldDismiss(40, 400, 1.2)).toBe(true)
    expect(shouldDismiss(10, 400, 1.2)).toBe(false)
  })
  it('never closes when the sheet is at rest or dragged up, or has no height', () => {
    expect(shouldDismiss(0, 400, 5)).toBe(false)
    expect(shouldDismiss(-30, 400, 5)).toBe(false)
    expect(shouldDismiss(50, 0, 5)).toBe(false)
  })
})

describe('backdropOpacity', () => {
  it('fades from 1 to 0 as the sheet leaves, and stays in range', () => {
    expect(backdropOpacity(0, 400)).toBe(1)
    expect(backdropOpacity(200, 400)).toBe(0.5)
    expect(backdropOpacity(900, 400)).toBe(0)
    expect(backdropOpacity(-10, 400)).toBe(1)
    expect(backdropOpacity(10, 0)).toBe(1)
  })
})
