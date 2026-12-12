import { Button } from '../../../components/ui'
import type { Totals } from '../../../lib/pricing'
import { CartTotals } from '../cart/CartTotals'
import { tp } from '../i18nPages'
import { OrderDetails, type Summary } from './OrderDetails'
import { advanceFor } from './advance'
import { PaymentMethods } from './PaymentMethods'
import { UpiPayCard } from './UpiPayCard'

interface Props {
  summary: Summary
  totals: Totals
  methods: ('upi' | 'cod' | 'online')[]
  method: 'upi' | 'cod' | 'online'
  onMethod: (m: 'upi' | 'cod' | 'online') => void
  error?: string
  /** Why the order cannot be placed (a sentence), or null. */
  blocked: string | null
  failure: string | null
  /** The shop's Pay on delivery advance percent (0 = none). */
  advancePercent: number
  /** The UPI card shown before Place Order: what to pay now (paise) and the shop's UPI details, or null for no card. */
  upi: { amount: number; advance: boolean; shopName: string; details: { upi_id: string; payee_name: string | null } } | null
  utr: string
  onUtr: (v: string) => void
  utrError: boolean
  placing: boolean
  onPlace: () => void
}

/** Step 3 (Figma 869:762): the order at a glance, what it costs, how to pay, and Place Order. */
export function PaymentStep({
  summary,
  totals,
  methods,
  method,
  onMethod,
  error,
  blocked,
  failure,
  advancePercent,
  upi,
  utr,
  onUtr,
  utrError,
  placing,
  onPlace,
}: Props) {
  return (
    <>
      <OrderDetails summary={summary} />
      <CartTotals totals={totals} />
      <PaymentMethods
        methods={methods}
        value={method}
        onChange={onMethod}
        error={error}
        advance={advancePercent > 0 ? { percent: advancePercent, amount: advanceFor(totals.total, advancePercent) } : undefined}
      />
      {upi && <UpiPayCard {...upi} utr={utr} onUtr={onUtr} utrError={utrError} />}
      {blocked && (
        <p role="alert" className="text-sm text-danger-ink">
          {blocked}
        </p>
      )}
      {failure && (
        <p role="alert" className="text-sm text-danger-ink">
          {failure}
        </p>
      )}
      <Button block disabled={placing || blocked !== null || utrError} onClick={onPlace}>
        {placing ? tp('checkout.placing') : tp('checkout.place')}
      </Button>
    </>
  )
}
