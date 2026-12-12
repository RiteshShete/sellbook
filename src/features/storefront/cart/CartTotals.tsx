import { formatINR } from '../../../lib/money'
import type { Totals } from '../../../lib/pricing'
import { tp } from '../i18nPages'

/** "Price Details" (Figma 869:526): subtotal, what the offers save, delivery and the total. Shared by cart and payment. */
export function CartTotals({ totals }: { totals: Totals }) {
  return (
    <section
      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface pb-4 pl-3 pr-3 pt-2"
      aria-label={tp('cart.priceDetails')}
    >
      <h2 className="font-medium leading-[22px]">{tp('cart.priceDetails')}</h2>
      <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-[13px] text-[15px] leading-[18px]">
        <dt className="text-body">{tp('cart.subtotal')}</dt>
        <dd className="text-right">{formatINR(totals.subtotal)}</dd>
        {totals.offerSavings > 0 && (
          <>
            <dt className="text-body">{tp('cart.savings')}</dt>
            <dd className="text-right font-semibold text-success">
              {formatINR(totals.offerSavings)}
            </dd>
          </>
        )}
        <dt className="text-body">{tp('cart.delivery')}</dt>
        <dd className="text-right font-semibold">
          {totals.deliveryFee === 0 ? tp('cart.free') : formatINR(totals.deliveryFee)}
        </dd>
        <dt className="col-span-2 h-px bg-border" aria-hidden />
        <dt className="text-[17px] font-semibold leading-[20.5px]">{tp('cart.total')}</dt>
        <dd className="text-right text-[22px] font-semibold leading-[26.5px] tracking-[-0.5px]">
          {formatINR(totals.total)}
        </dd>
      </dl>
    </section>
  )
}
