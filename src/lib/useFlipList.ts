import { useLayoutEffect, useRef, type RefObject } from 'react'
import type { Flip } from 'gsap/Flip'
import { gsapIfReady, loadGsap } from './lazyGsap'
import { prefersReducedMotion } from './motion'

type FlipState = ReturnType<typeof Flip.getState>

/**
 * When the rows of a list change (one leaves, a new one arrives, the order changes), the rows that stay slide to
 * their new place instead of jumping (GSAP Flip). `key` must change whenever the rows do (for example the ids joined).
 * Needs GSAP to be loaded already (it is fetched shortly after the app opens); until then, and with "reduce motion",
 * rows simply move as before. Rows must keep their React `key`, so the same element is found again.
 */
export function useFlipList(list: RefObject<HTMLElement | null>, key: string) {
  const layout = useRef<FlipState | null>(null) // where the rows were after the previous change

  useLayoutEffect(() => {
    const kit = gsapIfReady()
    const el = list.current
    if (!el) return
    if (!kit) {
      // GSAP has not arrived yet: note where the rows are as soon as it does, so the next change can slide.
      layout.current = null
      void loadGsap().then((k) => {
        if (k && el.isConnected && !layout.current)
          layout.current = k.Flip.getState(Array.from(el.children))
      })
      return
    }
    const rows = Array.from(el.children)
    kit.gsap.killTweensOf(rows)
    kit.gsap.set(rows, { clearProps: 'transform' }) // read the true, final layout
    const after = kit.Flip.getState(rows)
    if (layout.current && !prefersReducedMotion()) {
      kit.Flip.from(layout.current, { targets: rows, duration: 0.35, ease: 'power2.out' })
    }
    layout.current = after
  }, [list, key])
}
