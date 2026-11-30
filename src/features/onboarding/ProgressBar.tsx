/** A thin bar with its text; the text carries the meaning, the bar is only a picture of it. */
export function ProgressBar({
  done,
  total,
  label,
}: {
  done: number
  total: number
  label: string
}) {
  return (
    <div className="flex flex-col gap-1">
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-label={label}
        className="h-2 overflow-hidden rounded-full bg-surface-2"
      >
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${total === 0 ? 0 : (done / total) * 100}%` }}
        />
      </div>
      <p className="text-sm text-muted">{label}</p>
    </div>
  )
}
