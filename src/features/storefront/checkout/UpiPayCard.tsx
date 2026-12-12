import { Input } from '../../../components/ui'
import { formatINR } from '../../../lib/money'
import { orderUpiNote } from '../../../lib/upi'
import { tp } from '../i18nPages'
import { UpiPayBlock } from '../track/UpiPayBlock'
import { cleanUtr } from '../track/utr'
import type { PayDetails } from './payDetails'

interface Props {
  /** What to pay now, in paise: the order total, or the advance for Pay on Delivery. */
  amount: number
  /** Pay on Delivery advance (then the rest is paid when the order arrives). */
  advance: boolean
  shopName: string
  details: { upi_id: string; payee_name: string | null }
  utr: string
  onUtr: (v: string) => void
  utrError: boolean
}

/** The UPI card of the payment step (Figma 869:762): pay first if you like, add the UTR, then Place Order. Nothing is verified here. */
export function UpiPayCard({ amount, advance, shopName, details, utr, onUtr, utrError }: Props) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4" aria-label={tp('checkout.upiCard')}>
      <h2 className="font-medium">{advance ? tp('checkout.upiCardAdvance') : tp('checkout.upiCard')}</h2>
      <p className="text-3xl font-semibold tabular-nums">{formatINR(amount)}</p>
      <p className="text-sm text-muted">{tp('checkout.upiCardHint')}</p>
      <UpiPayBlock amount={amount} vpa={details.upi_id} payee={details.payee_name} note={orderUpiNote(null, shopName)} />
      <Input
        label={tp('checkout.utr')}
        inputMode="numeric"
        autoComplete="off"
        value={utr}
        onChange={(e) => onUtr(cleanUtr(e.target.value))}
        error={utrError ? tp('pay.utrError') : undefined}
      />
      <p className="text-sm text-muted">{tp('checkout.utrHelp')}</p>
    </section>
  )
}

export type { PayDetails }
