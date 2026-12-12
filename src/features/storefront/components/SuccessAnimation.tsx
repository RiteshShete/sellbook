import { useEffect, useRef, useState } from 'react'
import { hexToRgb, type Rgb } from '../../../lib/lottieColors'
import { swapLottieColors } from '../../../lib/lottieSwap'
import { Ico } from './Ico'

/** The animation's blues and where they go: big disc to the soft green, small disc to the green, the shadow to the dark green. */
const SWAPS: [from: Rgb, token: string, fallback: Rgb][] = [
  [[0.5647, 0.6941, 0.9961], '--success-soft', [0.85, 0.94, 0.86]],
  [[0.2078, 0.3294, 0.9647], '--success', [0.08, 0.5, 0.24]],
  [[0.0784, 0.0627, 0.2235], '--success-ink', [0.08, 0.33, 0.18]],
]

/**
 * The order-placed tick (Lottie, src/assets/animations/success.json) in the shop's green. It says the order went through,
 * so it is announced as a picture with a label, plays once, and always plays (it is 3 seconds and does not loop or flash).
 * If lottie-web cannot load, a still green tick takes its place, so the status is never missing.
 */
export function SuccessAnimation({
  label,
  className = 'size-44',
}: {
  label: string
  className?: string
}) {
  const box = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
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
        const anim = lottie.default.loadAnimation({
          container: el,
          renderer: 'svg',
          loop: false,
          autoplay: true,
          animationData: swapLottieColors(data.default, colours),
        })
        destroy = () => anim.destroy()
      })
      .catch((e: unknown) => {
        console.warn('Success animation unavailable, showing a still tick', e)
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
      destroy?.()
    }
  }, [])
  if (failed) {
    return (
      <div role="img" aria-label={label} className={`${className} grid place-items-center`}>
        <span className="grid size-28 place-items-center rounded-full bg-success text-on-success">
          <Ico name="check" size={56} />
        </span>
      </div>
    )
  }
  return <div ref={box} role="img" aria-label={label} className={className} />
}
