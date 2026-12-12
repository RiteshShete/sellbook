import { Input, toast } from '../../../components/ui'
import { formatINR } from '../../../lib/money'
import { TickBox } from '../components/TickBox'
import { tp } from '../i18nPages'
import { cleanUtr } from '../track/utr'

/**
 * "Confirm Payment" (Figma 869:762): shown while a UPI payment is asked for before Place Order. Tick "I have paid" (and add
 * the UTR if you have it) and the shop is told right after the order is placed. Only the owner's tap marks it paid.
 */
export function ConfirmPayment({
  amount,
  utr,
  onUtr,
  utrError,
  paid,
  onPaid,
}: {
  amount: number
  utr: string
  onUtr: (v: string) => void
  utrError: boolean
  paid: boolean
  onPaid: (v: boolean) => void
}) {
  function paste() {
    navigator.clipboard.readText().then(
      (text) => onUtr(cleanUtr(text)),
      () => toast.error(tp('checkout.pasteFailed')),
    )
  }
  return (
    <section className="flex flex-col gap-2.5" aria-label={tp('checkout.confirmTitle')}>
      <h2 className="pt-2 font-semibold leading-6">{tp('checkout.confirmTitle')}</h2>
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-3">
        <p className="text-[13px] leading-[19.5px] text-muted">{tp('checkout.confirmHint')}</p>
        <div className="flex items-start gap-2.5">
          <div className="min-w-0 flex-1">
            <Input
              label={tp('checkout.utrLabel')}
              inputMode="numeric"
              autoComplete="off"
              value={utr}
              onChange={(e) => onUtr(cleanUtr(e.target.value))}
              error={utrError ? tp('pay.utrError') : undefined}
            />
          </div>
          <button
            type="button"
            onClick={paste}
            className="mt-6 inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl bg-primary px-5 text-base font-medium text-primary-fg active:bg-primary-active"
          >
            {tp('checkout.paste')}
          </button>
        </div>
        <TickBox checked={paid} onChange={onPaid}>
          {tp('checkout.iPaid', { amount: formatINR(amount) })}
        </TickBox>
      </div>
    </section>
  )
}
