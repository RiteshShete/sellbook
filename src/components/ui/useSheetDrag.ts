import { useEffect, useRef, type RefObject } from 'react'
import { loadGsap } from '../../lib/lazyGsap'
import { prefersReducedMotion } from '../../lib/motion'
import { backdropOpacity, shouldDismiss } from '../../lib/sheetDrag'

/**
 * Swipe a bottom sheet down to close it. Only the handle / title bar starts a drag (the content keeps scrolling
 * normally); a short or slow pull springs back, a long or fast one slides the sheet away and then closes it. Needs
 * GSAP (loaded on demand): until it arrives, or if it cannot load, the sheet still closes with the X, Escape and a
 * tap on the backdrop. "Reduce motion": no spring or slide, the sheet just follows the finger and closes or snaps back.
 */
export function useSheetDrag(
  active: boolean,
  sheet: RefObject<HTMLElement | null>,
  handle: RefObject<HTMLElement | null>,
  backdrop: RefObject<HTMLElement | null>,
  onClose: () => void,
) {
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })

  useEffect(() => {
    if (!active) return
    let cancelled = false
    let kill: (() => void) | undefined
    void loadGsap().then((kit) => {
      const el = sheet.current
      const grip = handle.current
      const dim = backdrop.current
      if (cancelled || !kit || !el || !grip || !dim) return
      const { gsap, Draggable } = kit
      gsap.set(el, { y: 0 }) // GSAP may arrive while the CSS slide-in still runs; start from rest, not from the half-way position
      const calm = prefersReducedMotion()
      let lastY = 0
      let lastT = 0
      let speed = 0 // px per ms, downwards, over the last move
      const [drag] = Draggable.create(el, {
        type: 'y',
        trigger: grip,
        bounds: { minY: 0, maxY: window.innerHeight },
        dragClickables: false, // the X button must still just click
        onPress() {
          lastY = this.y
          lastT = performance.now()
          speed = 0
        },
        onDrag() {
          const now = performance.now()
          if (now > lastT) speed = (this.y - lastY) / (now - lastT)
          lastY = this.y
          lastT = now
          dim.style.opacity = String(backdropOpacity(this.y, el.offsetHeight))
        },
        onRelease() {
          const height = el.offsetHeight
          if (shouldDismiss(this.y, height, speed)) {
            gsap.to(dim, { opacity: 0, duration: calm ? 0 : 0.2 })
            gsap.to(el, {
              y: height,
              duration: calm ? 0 : 0.2,
              ease: 'power2.in',
              onComplete: () => closeRef.current(),
            })
          } else {
            gsap.to(dim, { opacity: 1, duration: calm ? 0 : 0.3 })
            gsap.to(el, { y: 0, duration: calm ? 0 : 0.45, ease: 'back.out(1.6)' })
          }
        },
      })
      kill = () => {
        drag?.kill()
        gsap.set([el, dim], { clearProps: 'transform,opacity' })
      }
    })
    return () => {
      cancelled = true
      kill?.()
    }
  }, [active, sheet, handle, backdrop])
}
