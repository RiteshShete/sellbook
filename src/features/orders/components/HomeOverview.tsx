import { ChefHat, MoneyWavy, Truck, type Icon } from '@phosphor-icons/react'
import { Link } from 'react-router-dom'
import { Skeleton } from '../../../components/ui'
import { addMoney, formatINR } from '../../../lib/money'
import { useAnimatedNumber } from '../../../lib/useAnimatedNumber'
import { usePendingPayments } from '../../analytics/hooks/useAnalytics'
import { useOrders } from '../hooks/useOrders'

/**
 * Where the work stands, at a glance. Each card is a link to the screen where that work is done:
 *  - To prepare: the number of New orders; opens Home's "To prepare" view (items added up per product)
 *  - To deliver: the number of Ready orders; opens Delivery
 *  - Unpaid: money still owed on DELIVERED orders not marked paid (B5: Outstanding); opens Pending payments.
 *    A Ready order is not in it until it is delivered.
 */
export function HomeOverview() {
  const fresh = useOrders('new', '')
  const ready = useOrders('ready', '')
  const pending = usePendingPayments()
  const unpaid = pending.data ? addMoney(...pending.data.map((p) => p.total)) : undefined

  // Flat fills straight from the Figma (there are no tokens for these three tints yet).
  return (
    <div className="flex gap-2">
      <Card
        tone="bg-card-prepare"
        Icon={ChefHat}
        label="To prepare"
        value={fresh.data?.length}
        failed={fresh.isError}
        to="/?view=prep"
      />
      <Card
        tone="bg-card-deliver"
        Icon={Truck}
        label="To deliver"
        value={ready.data?.length}
        failed={ready.isError}
        to="/orders?tab=ready"
      />
      <Card
        tone="bg-card-unpaid"
        Icon={MoneyWavy}
        label="Unpaid"
        value={unpaid}
        format={formatINR}
        failed={pending.isError}
        to="/analytics"
      />
    </div>
  )
}

interface CardProps {
  /** Background fill class. */
  tone: string
  Icon: Icon
  label: string
  /** Count, or paise for money; rolls to its new value when it changes. */
  value: number | undefined
  format?: (n: number) => string
  /** A failed query shows a dash (the card still opens its screen, which has the retry), never a stuck skeleton. */
  failed?: boolean
  to: string
}

function Card({ tone, Icon, label, value, format, failed = false, to }: CardProps) {
  const rolled = useAnimatedNumber(value)
  const text = failed ? '—' : rolled === undefined ? undefined : (format ?? String)(rolled)
  return (
    <Link
      to={to}
      replace={to.startsWith('/?')}
      className={`flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl px-3 py-2.5 text-left text-text ${tone}`}
    >
      <span className="flex flex-col items-start gap-0.5 text-sm leading-5 font-medium whitespace-nowrap">
        <Icon size={20} aria-hidden className="shrink-0" />
        {label}
      </span>
      {text === undefined ? (
        <Skeleton className="my-1.5 h-7 w-12" />
      ) : (
        <span className="block h-[40.77px] truncate py-[1.2px] text-2xl leading-[38.4px] font-semibold tracking-[-0.6px] tabular-nums">
          {text}
        </span>
      )}
    </Link>
  )
}
