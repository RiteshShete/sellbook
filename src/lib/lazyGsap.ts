import type { gsap as GsapCore } from 'gsap'
import type { Draggable as DraggableClass } from 'gsap/Draggable'
import type { Flip as FlipClass } from 'gsap/Flip'

/**
 * GSAP (approved by the owner on 10 Dec 2026) is fetched on demand, never in the first download: `loadGsap()` for
 * code that can wait a moment (a sheet that has just opened), `gsapIfReady()` for code that must act in the same frame
 * (a list that re-orders) - it is null until the chunk has arrived, and the caller then simply skips the animation.
 * Everything that uses it is an enhancement: with GSAP missing or "reduce motion" on, the app works as before.
 */
export interface GsapKit {
  gsap: typeof GsapCore
  Draggable: typeof DraggableClass
  Flip: typeof FlipClass
}

let ready: GsapKit | null = null
let loading: Promise<GsapKit | null> | null = null

export function loadGsap(): Promise<GsapKit | null> {
  loading ??= Promise.all([import('gsap'), import('gsap/Draggable'), import('gsap/Flip')])
    .then(([core, drag, flip]) => {
      core.gsap.registerPlugin(drag.Draggable, flip.Flip)
      ready = { gsap: core.gsap, Draggable: drag.Draggable, Flip: flip.Flip }
      return ready
    })
    .catch(() => {
      loading = null // offline or blocked: stay on the plain version, try again next time
      return null
    })
  return loading
}

export const gsapIfReady = (): GsapKit | null => ready
