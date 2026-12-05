/** "x,y x,y ..." for a polyline: the daily sales scaled into a w x h box (flat in the middle when there is nothing to draw). */
export function sparklinePoints(values: number[], w: number, h: number): string {
  if (values.length < 2) return `0,${h / 2} ${w},${h / 2}`
  const max = Math.max(...values)
  const min = Math.min(...values)
  const span = max - min || 1
  return values
    .map(
      (v, i) =>
        `${((i / (values.length - 1)) * w).toFixed(1)},${(h - ((v - min) / span) * h).toFixed(1)}`,
    )
    .join(' ')
}
