import { describe, expect, it } from 'vitest'
import { swapLottieColors } from './lottieSwap'

describe('swapLottieColors', () => {
  const data = {
    layers: [
      {
        shapes: [
          {
            ty: 'gr',
            it: [
              { ty: 'fl', c: { k: [0.2078, 0.3294, 0.9647] } },
              { ty: 'fl', c: { k: [1, 1, 1] } },
              { ty: 'st', c: { k: [0, 0, 0] } },
            ],
          },
        ],
      },
    ],
  }
  it('swaps only the listed colour, leaves the rest and the original untouched', () => {
    const out = swapLottieColors(data, [
      [
        [0.2078, 0.3294, 0.9647],
        [0, 0.5, 0],
      ],
    ])
    const [fill, white, stroke] = out.layers[0]?.shapes[0]?.it ?? []
    expect(fill?.c.k).toEqual([0, 0.5, 0, 1])
    expect(white?.c.k).toEqual([1, 1, 1])
    expect(stroke?.c.k).toEqual([0, 0, 0])
    expect(data.layers[0]?.shapes[0]?.it[0]?.c.k).toEqual([0.2078, 0.3294, 0.9647])
  })
})
