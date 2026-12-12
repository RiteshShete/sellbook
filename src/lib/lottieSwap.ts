import type { Rgb } from './lottieColors'

interface Node {
  ty?: string
  c?: { k?: unknown }
  it?: Node[]
  shapes?: Node[]
  layers?: Node[]
}

/** True when two Lottie colours are the same to within rounding (the exports keep 4 decimals). */
const same = (a: unknown, b: Rgb) =>
  Array.isArray(a) && b.every((v, i) => Math.abs((a[i] as number) - v) < 0.002)

/**
 * A copy with each listed fill or stroke colour swapped for its replacement; every other colour is left alone.
 * Unlike `recolorLottie` this keeps the artwork's white tick and stars. Its own file so only the order-placed page loads it.
 */
export function swapLottieColors<T>(data: T, pairs: [from: Rgb, to: Rgb][]): T {
  const copy = structuredClone(data)
  const visit = (n: Node) => {
    if ((n.ty === 'st' || n.ty === 'fl') && Array.isArray(n.c?.k)) {
      const hit = pairs.find(([from]) => same(n.c?.k, from))
      if (hit && n.c) n.c.k = [...hit[1], (n.c.k as number[])[3] ?? 1]
    }
    for (const child of [...(n.it ?? []), ...(n.shapes ?? []), ...(n.layers ?? [])]) visit(child)
  }
  visit(copy as Node)
  return copy
}
