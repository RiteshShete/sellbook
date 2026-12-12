import { useEffect, useRef } from 'react'
import { hexToRgb, type Rgb } from '../../../lib/lottieColors'
import { swapLottieColors } from '../../../lib/lottieSwap'
import { prefersReducedMotion } from '../../../lib/motion'

/** The animation's blues and where they go: big disc to the soft green, small disc to the green, the shadow to the dark green. */
const SWAPS: [from: Rgb, token: string, fallback: Rgb][] = [
  [[0.5647, 0.6941, 0.9961], '--success-soft', [0.85, 0.94, 0.86]],
  [[0.2078, 0.3294, 0.9647], '--success', [0.08, 0.5, 0.24]],
  [[0.0784, 0.0627, 0.2235], '--success-ink', [0.08, 0.33, 0.18]],
]

/**
 * The order-placed tick (Lottie, src/assets/animations/success.json), in the shop's green. Plays once; with "reduce motion"
 * it shows the finished picture. lottie-web loads on first use. If it cannot load, nothing is shown (it is decoration).
 */
export function SuccessAnimation({ className = 'size-44' }: { className?: string }) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let cancelled = false
    let destroy: (() => void) | undefined
    void Promise.all([
      import('lottie-web/build/player/lottie_light'),
      import('../../../assets/animations/success.json'),
    ])
      .then(([lottie, data]) => {
        const el = box.current
        if (cancelled || !el) return
        const css = getComputedStyle(el)
        const colours = SWAPS.map(([from, token, fallback]): [Rgb, Rgb] => [
          from,
          hexToRgb(css.getPropertyValue(token)) ?? fallback,
        ])
        const still = prefersReducedMotion()
        const anim = lottie.default.loadAnimation({
          container: el,
          renderer: 'svg',
          loop: false,
          autoplay: !still,
          animationData: swapLottieColors(data.default, colours),
        })
        if (still) anim.goToAndStop(anim.totalFrames - 1, true)
        destroy = () => anim.destroy()
      })
      .catch((e: unknown) => console.warn('Success animation unavailable', e))
    return () => {
      cancelled = true
      destroy?.()
    }
  }, [])
  return <div ref={box} aria-hidden className={className} />
}
