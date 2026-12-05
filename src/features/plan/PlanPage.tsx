import { ArrowUpRight, Check } from 'lucide-react'
import { useState } from 'react'
import { Page } from '../../app/Page'
import { Button, ErrorState, PlanPill, Skeleton } from '../../components/ui'
import { formatDate } from '../../lib/dates'
import { formatBytes } from '../../lib/format'
import { formatINR } from '../../lib/money'
import meterArt from '../../assets/plans/strip-meter.jpg'
import baseArt from '../../assets/plans/strip-base.jpg'
import proArt from '../../assets/plans/strip-pro.jpg'
import trialArt from '../../assets/plans/strip-trial.jpg'
import { PayPanel, RequestStatus } from './components/PayPanel'
import { useExportMyData, usePlan, usePlanLimits } from './hooks/usePlan'
import { TIER_LABEL, type Plan, type PlanLimit, type Tier } from './schemas'

const STATUS_TEXT: Record<Plan['status'], string> = {
  trial: 'Free trial',
  active: 'Active',
  grace_readonly: 'Ended: read-only',
  locked: 'Ended: locked',
}

/** "Your plan": what the shop is on, how much of it is used, and what each plan offers. */
export function PlanPage() {
  const plan = usePlan()
  const limits = usePlanLimits()
  const [paying, setPaying] = useState<PlanLimit | null>(null)

  return (
    <Page title="Manage Plans" back="/more">
      {plan.isPending || limits.isPending ? (
        <div className="flex flex-col gap-3" role="status" aria-label="Loading">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
      ) : plan.isError || limits.isError ? (
        <ErrorState
          error={plan.error ?? limits.error}
          onRetry={() => void Promise.all([plan.refetch(), limits.refetch()])}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <Current plan={plan.data} />
          <RequestStatus plan={plan.data} />
          <h2 className="mt-2 font-display text-xl">Plans</h2>
          {limits.data.map((l) => (
            <TierCard
              key={l.tier}
              limit={l}
              current={l.tier === plan.data.tier}
              onPay={canPay(plan.data, l) ? () => setPaying(l) : undefined}
            />
          ))}
          <PayPanel plan={plan.data} limit={paying} onClose={() => setPaying(null)} />
          <YourData />
        </div>
      )}
    </Page>
  )
}

/** A paid tier can be bought unless a payment is already waiting, or it would be a downgrade from running Pro. */
function canPay(plan: Plan, limit: PlanLimit): boolean {
  if (limit.tier === 'trial' || plan.request?.status === 'pending') return false
  const proRunning = plan.tier === 'pro' && plan.status === 'active'
  return !(proRunning && limit.tier === 'base')
}

function Current({ plan }: { plan: Plan }) {
  const ended = plan.status === 'grace_readonly' || plan.status === 'locked'
  return (
    <section className="relative flex flex-col gap-3 overflow-hidden rounded-2xl bg-white p-5">
      <img
        src={meterArt}
        alt=""
        className="pointer-events-none absolute inset-0 h-full w-full scale-[2.4] object-cover object-[50%_58%] opacity-65"
      />
      <div className="relative z-10 flex flex-col gap-3">
        {ended && <p className="text-sm font-medium text-danger-ink">{STATUS_TEXT[plan.status]}</p>}
        {plan.ends_at && (
          <p className="text-sm text-muted">
            {ended ? 'Ended' : 'Runs until'} {formatDate(plan.ends_at)}
            {plan.status === 'grace_readonly' && plan.readonly_until
              ? `. You can read your data; from ${formatDate(plan.readonly_until)} the shop is locked until you renew.`
              : ''}
          </p>
        )}
        <UsageMeter
          label={plan.limits.orders_scope === 'month' ? 'Orders this month' : 'Orders'}
          used={plan.usage.orders}
          limit={plan.limits.orders}
        />
        <UsageMeter label="Products" used={plan.usage.products} limit={plan.limits.products} />
        <UsageMeter
          label="Bill pictures"
          used={plan.storage.used}
          limit={plan.storage.limit}
          format={formatBytes}
        />
        {plan.storage.keep_days !== null && (
          <p className="text-sm text-muted">
            Bill pictures are kept {plan.storage.keep_days} days, then removed to save space. The
            bill stays and you can make the picture again any time, with the same bill number.
          </p>
        )}
      </div>
    </section>
  )
}

function UsageMeter(props: {
  label: string
  used: number
  limit: number | null
  /** How a number is shown (bytes for storage); counts by default. */
  format?: (n: number) => string
}) {
  const { label, used, limit, format = String } = props
  const pct = limit === null ? 0 : Math.min(100, Math.round((used / limit) * 100))
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="tabular-nums">
          {limit === null ? `${format(used)} · no limit` : `${format(used)} of ${format(limit)}`}
        </span>
      </div>
      {limit !== null && (
        <div
          role="progressbar"
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={limit}
          aria-valuenow={Math.min(used, limit)}
          aria-valuetext={`${format(used)} of ${format(limit)}`}
          className="mt-1 h-2 overflow-hidden rounded-full bg-white/75"
        >
          <div
            className={`h-full rounded-full ${pct >= 80 ? 'bg-danger' : label === 'Orders' || label.startsWith('Orders') ? 'bg-teal' : 'bg-meter-bar'}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </div>
  )
}

const FREE_POINTS = [
  'Orders, bills with UPI QR, Paid marking',
  'Products and offers',
  'Your online shop link, with colors & fonts',
  'Money reports and Help',
]
const PRO_POINTS = [
  'Order export, product import and the "To prepare" list',
  'Order history with undo',
  'Reports for earlier months',
  'Voice ordering, Activity log, pending payments by age',
]

/** What a plan includes, as the plan screen lists it: each paid plan builds on the one before. */
function planPoints(limit: PlanLimit): string[] {
  const orders =
    limit.orders_limit === null
      ? 'Unlimited orders'
      : `Up to ${limit.orders_limit} orders${limit.orders_scope === 'month' ? ' a month' : ''}`
  const products =
    limit.products_limit === null
      ? 'Any number of products'
      : `Up to ${limit.products_limit} products`
  if (limit.tier === 'trial') {
    return [
      ...FREE_POINTS,
      `Up to ${limit.orders_limit ?? 'any number of'} orders and ${limit.products_limit ?? 'any number of'} products`,
    ]
  }
  return [
    limit.tier === 'base' ? 'Everything in Free' : 'Everything in Base',
    orders,
    products,
    ...(limit.pro_features ? PRO_POINTS : []),
  ]
}

const STRIP_ART: Record<Tier, string> = { trial: trialArt, base: baseArt, pro: proArt }
const CARD_BORDER: Record<Tier, string> = {
  trial: 'border-plan-trial-line',
  base: 'border-plan-base-line',
  pro: 'border-plan-pro-line',
}

function TierCard(props: { limit: PlanLimit; current: boolean; onPay?: () => void }) {
  const { limit, current, onPay } = props
  const name = TIER_LABEL[limit.tier]
  const paid = limit.price_paise > 0
  // The coloured strip under the card: the action when there is one, else "Current Plan" on the plan the shop is on.
  const strip = onPay
    ? {
        art: STRIP_ART[limit.tier],
        text: `${current ? 'Renew' : 'Upgrade to'} ${name}`,
        dark: false,
      }
    : current
      ? { art: STRIP_ART.trial, text: 'Current Plan', dark: false }
      : null
  const stripClass =
    'relative flex min-h-11 items-center justify-center gap-2 text-xl font-semibold text-white'
  return (
    <div className="relative w-full overflow-hidden rounded-[20px]">
      {strip && (
        <>
          <img
            src={strip.art}
            alt=""
            className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full object-cover"
          />
          <span className="absolute inset-x-0 bottom-0 h-24 bg-black/30" aria-hidden />
        </>
      )}
      <section
        className={`relative flex flex-col gap-5 rounded-[20px] border bg-surface p-4 ${CARD_BORDER[limit.tier]}`}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-[32px] leading-tight font-bold tracking-tight">{name}</h3>
            {!paid && <p className="font-medium text-muted">Free for {limit.period_days} days</p>}
          </div>
          {limit.tier === 'base' && (
            <PlanPill kind="basic" size="sm">
              Basic
            </PlanPill>
          )}
          {limit.tier === 'pro' && <PlanPill size="sm">Recommended</PlanPill>}
        </div>
        <div>
          <p className="font-semibold">Includes</p>
          <ul className="mt-1.5 flex flex-col gap-1">
            {planPoints(limit).map((p) => (
              <li key={p} className="flex gap-2">
                <Check className="mt-1 h-4 w-4 shrink-0 text-teal" aria-hidden />
                {p}
              </li>
            ))}
          </ul>
        </div>
        {paid && (
          <p className="text-2xl font-semibold tabular-nums">
            {formatINR(limit.price_paise)} <span className="text-base text-muted">/month</span>
          </p>
        )}
      </section>
      {strip &&
        (onPay ? (
          <button type="button" onClick={onPay} className={`-mt-5 w-full pt-5 pb-3 ${stripClass}`}>
            {strip.text}
            <ArrowUpRight className="h-5 w-5" aria-hidden />
          </button>
        ) : (
          <p className={`-mt-5 pt-5 pb-3 ${stripClass}`}>{strip.text}</p>
        ))}
    </div>
  )
}

/** Taking your data with you: one file with everything entered (also what the Privacy page promises). */
function YourData() {
  const save = useExportMyData()
  return (
    <section className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-display text-lg">Your data</h2>
      <p className="text-sm text-muted">
        Save everything you have entered (products, orders, bills and settings) as one file. Do it
        now and then as your own backup.
      </p>
      <Button variant="secondary" disabled={save.isPending} onClick={() => save.mutate()}>
        {save.isPending ? 'Saving…' : 'Download my data'}
      </Button>
    </section>
  )
}
