import { TrendingDown, TrendingUp } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatINR } from '../../../lib/money'
import { percentChange, type MonthAnalytics } from '../schemas'
import { sparklinePoints } from '../sparkline'

interface Props {
  current: MonthAnalytics
  /** Previous month, for the deltas; undefined while it loads or if it failed. */
  previous: MonthAnalytics | undefined
  /** "Sep" */
  previousLabel: string
}

/** Headline numbers for the month: a Sales card with its trend, then Orders and Units, each with its change vs the previous month. */
export function KpiGrid({ current: c, previous: p, previousLabel }: Props) {
  const delta = (pick: (a: MonthAnalytics) => number) =>
    p ? percentChange(pick(c), pick(p)) : undefined
  const trend = c.daily.map((d) => d.sales)

  return (
    <div className="flex flex-col gap-3">
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-semibold">Sales</h2>
            <p className="font-display text-4xl tracking-tight text-success tabular-nums break-words">
              {formatINR(c.sales)}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <svg viewBox="0 0 80 28" className="h-7 w-20" role="img" aria-label="Daily sales trend">
              <polyline
                points={sparklinePoints(trend, 80, 28)}
                fill="none"
                stroke="var(--color-warning)"
                strokeWidth="2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
            <Delta change={delta((a) => a.sales)} vs={previousLabel} />
          </div>
        </div>
        <dl className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <Legend dot="bg-kpi-collected" label="Collected" value={formatINR(c.collected)} />
          <Legend dot="bg-lime" label="Avg order" value={formatINR(c.aov)} />
          <Link
            to="/analytics"
            aria-label={`Outstanding, all time: ${formatINR(c.outstanding_total)}, ${c.outstanding_count} unpaid. Open pending payments`}
            className="min-w-0"
          >
            <Legend
              dot="bg-kpi-outstanding"
              label="Outstanding"
              value={formatINR(c.outstanding_total)}
            />
          </Link>
        </dl>
      </section>
      <div className="grid grid-cols-2 gap-3">
        <Stat
          label="Orders"
          value={String(c.orders)}
          change={delta((a) => a.orders)}
          vs={previousLabel}
        />
        <Stat
          label="Units"
          value={String(c.units)}
          change={delta((a) => a.units)}
          vs={previousLabel}
        />
      </div>
    </div>
  )
}

function Legend(props: { dot: string; label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col">
      <dt className="flex items-center gap-1.5 text-muted">
        <span className={`h-2 w-2 shrink-0 rounded-full ${props.dot}`} aria-hidden />
        {props.label}
      </dt>
      <dd className="font-semibold tabular-nums">{props.value}</dd>
    </div>
  )
}

function Stat(props: {
  label: string
  value: string
  change: number | null | undefined
  vs: string
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-2xl border border-border bg-surface p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="font-semibold">{props.label}</p>
        <Delta change={props.change} vs={props.vs} />
      </div>
      <p className="font-display text-[28px] leading-7 tabular-nums">{props.value}</p>
    </div>
  )
}

/**
 * "↘ -92%": icon and sign carry the direction (the month it is compared with is read out for
 * screen readers); the colour only reinforces it.
 */
function Delta(props: { change: number | null | undefined; vs: string }) {
  const { change, vs } = props
  if (change === undefined) return null
  if (change === null) return <p className="shrink-0 pt-1 text-xs text-muted">n/a</p>
  const up = change >= 0
  const Icon = up ? TrendingUp : TrendingDown
  return (
    <p
      className={`flex shrink-0 items-center gap-1 pt-1 text-xs font-semibold ${up ? 'text-success-ink' : 'text-danger-ink'}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
      <span>
        {up ? '+' : ''}
        {change}%<span className="sr-only"> vs {vs}</span>
      </span>
    </p>
  )
}
