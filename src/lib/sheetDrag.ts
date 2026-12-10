/** Dismiss a dragged bottom sheet when it was pulled down past a quarter of its height, or flicked down fast. */
export const DISMISS_FRACTION = 0.25
export const DISMISS_VELOCITY = 0.6 // px per ms, downwards

export function shouldDismiss(y: number, height: number, velocity: number): boolean {
  if (y <= 0 || height <= 0) return false
  return y >= height * DISMISS_FRACTION || (velocity >= DISMISS_VELOCITY && y > 24)
}

/** How visible the dark backdrop stays while the sheet is dragged: 1 at rest, 0 when fully pulled off. */
export function backdropOpacity(y: number, height: number): number {
  if (height <= 0) return 1
  return Math.max(0, Math.min(1, 1 - y / height))
}
