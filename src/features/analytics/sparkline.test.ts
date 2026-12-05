import { describe, expect, it } from 'vitest'
import { sparklinePoints } from './sparkline'

describe('sparklinePoints', () => {
  it('scales the first value to the left edge and the highest to the top', () => {
    expect(sparklinePoints([0, 10, 5], 100, 20)).toBe('0.0,20.0 50.0,0.0 100.0,10.0')
  })
  it('draws a flat line for no data, one value or equal values', () => {
    expect(sparklinePoints([], 100, 20)).toBe('0,10 100,10')
    expect(sparklinePoints([7], 100, 20)).toBe('0,10 100,10')
    expect(sparklinePoints([4, 4], 100, 20)).toBe('0.0,20.0 100.0,20.0')
  })
})
