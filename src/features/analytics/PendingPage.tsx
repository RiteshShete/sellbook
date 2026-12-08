import { useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui'
import { formatDate } from '../../lib/dates'
import { pluralize } from '../../lib/format'
import { formatINR } from '../../lib/money'
import { usePendingPayments } from './hooks/useAnalytics'
import { bucketLabel, summarizeBuckets, type AgeBucket, type PendingRow } from './schemas'

/** Amount colours that warm up as payments get older (the label carries the meaning; all pass AA on the cream page). */
const BUCKET_TEXT: Record<AgeBucket, string> = {
  '0-7': 'text-success',
  '8-30': 'text-age-yellow',
  '31-60': 'text-age-orange',
  '60+': 'text-danger-deep',
}

/** Soft fills for the order-number bubbles, cycling down the list. */
const BUBBLES = ['bg-avatar-peach', 'bg-avatar-lime', 'bg-avatar-blue']

/** Delivered but unpaid orders, all time, oldest first, grouped into ageing buckets (first view of the Money screen). */
export function PendingBody() {
  const pending = usePendingPayments()
  const [bucket, setBucket] = useState<AgeBucket | null>(null)

  return (
    <>
      {pending.isPending ? (
        <div className="flex flex-col gap-3" role="status" aria-label="Loading">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : pending.isError ? (
        <ErrorState error={pending.error} onRetry={() => void pending.refetch()} />
      ) : pending.data.length === 0 ? (
        <EmptyState
          title="All paid up"
          description="Delivered orders that are not marked paid show up here."
        />
      ) : (
        <PendingList
          rows={pending.data}
          bucket={bucket}
          onBucket={(b) => setBucket((cur) => (cur === b ? null : b))}
        />
      )}
    </>
  )
}

function PendingList(props: {
  rows: PendingRow[]
  bucket: AgeBucket | null
  onBucket: (b: AgeBucket) => void
}) {
  const { rows, bucket, onBucket } = props
  const shown = bucket ? rows.filter((r) => r.bucket === bucket) : rows
  // Ageing is Pro: other plans get the plain list (the server sends no ages).
  const aged = rows.every((r) => r.bucket !== null)
  return (
    <div className="flex flex-col gap-5">
      {!aged && (
        <p className="text-sm text-muted">
          Grouping by age is Pro.{' '}
          <Link to="/plan" className="font-medium underline underline-offset-4">
            See plans
          </Link>
        </p>
      )}
      <div
        className={aged ? 'grid grid-cols-2 gap-4' : 'hidden'}
        role="group"
        aria-label="Filter by age"
      >
        {summarizeBuckets(rows).map((b) => (
          <button
            key={b.bucket}
            type="button"
            aria-pressed={bucket === b.bucket}
            onClick={() => onBucket(b.bucket)}
            className={`flex min-h-14 flex-col gap-4 rounded-2xl bg-surface p-3 text-left ${bucket === b.bucket ? 'border-2 border-border-strong' : 'border border-border'}`}
          >
            <span className="text-sm leading-6 font-semibold text-body">{bucketLabel(b.bucket)}</span>
            <span className="flex items-center justify-between">
              <span
                className={`font-display text-[28px] leading-7 tracking-[-0.02em] tabular-nums ${BUCKET_TEXT[b.bucket]}`}
              >
                {formatINR(b.total)}
              </span>
              <span className="text-sm leading-5 text-text/70">· {b.count}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-4">
        <p className="flex items-center justify-between leading-6 font-semibold">
          <span>Overdue orders</span>
          {aged && (
            <span className="text-sm font-semibold text-body">{bucket ? bucketLabel(bucket) : 'All'}</span>
          )}
        </p>
        <ul className="flex flex-col gap-2">
          {shown.map((r, i) => (
            <li key={r.id}>
              <Link
                to={`/orders/${r.id}`}
                className="flex min-h-16 items-center gap-2 rounded-2xl border border-border bg-surface p-3"
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base font-semibold ${BUBBLES[i % BUBBLES.length]}`}
                >
                  {r.order_no}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-lg leading-[25.6px] font-medium">{r.customer_name}</span>
                  <span className="block truncate text-sm text-muted">
                    Delivered {formatDate(r.delivered_at)}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end">
                  <span className="font-display text-[22px] font-semibold leading-6 tracking-tight tabular-nums text-danger">
                    {formatINR(r.total)}
                  </span>
                  {r.age_days !== null && (
                    <span className="text-sm text-muted">
                      {r.age_days === 0 ? 'today' : `${pluralize(r.age_days, 'day')} ago`}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
