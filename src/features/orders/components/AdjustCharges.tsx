import { Input } from '../../../components/ui'
import { formatINR, paiseToDecimalString } from '../../../lib/money'
import type { ChargeDraft } from '../adjustCharges'

interface Props {
  deliveryFee: number
  fee: string
  discount: string
  onFee: (v: string) => void
  onDiscount: (v: string) => void
  draft: ChargeDraft
}

/** Collapsed "Adjust charges": the courier's real delivery charge and an optional discount, with the new total. */
export function AdjustCharges({ deliveryFee, fee, discount, onFee, onDiscount, draft }: Props) {
  return (
    <details className="mb-3 rounded-2xl border border-border">
      <summary className="flex min-h-11 cursor-pointer list-none items-center px-4 text-sm font-medium text-body">
        Adjust charges
      </summary>
      <div className="flex flex-col gap-3 border-t border-border p-3">
        <Input
          label="Delivery charge (₹)"
          inputMode="decimal"
          value={fee}
          placeholder={paiseToDecimalString(deliveryFee)}
          onChange={(e) => onFee(e.target.value)}
        />
        <Input
          label="Extra discount (₹)"
          inputMode="decimal"
          value={discount}
          placeholder="0"
          onChange={(e) => onDiscount(e.target.value)}
        />
        <p className="text-sm" role="status">
          {draft.ok ? (
            <>New total <span className="font-semibold tabular-nums">{formatINR(draft.total)}</span></>
          ) : (
            <span className="text-danger">{draft.error}</span>
          )}
        </p>
      </div>
    </details>
  )
}
