import { formatINR } from '../../../lib/money'
import { orderUpiNote } from '../../../lib/upi'
import { Ico } from '../components/Ico'
import { tp } from '../i18nPages'
import { copy, upiLink, useUpiQr } from '../track/UpiPayBlock'

/**
 * What the selected UPI method grows into (Figma 869:762): the QR on the left, "Pay exactly" and the UPI ID on the right,
 * then Copy UPI ID and Open UPI app. The same link and QR as the order page; nothing is verified here.
 */
export function UpiMethodPanel({
  amount,
  shopName,
  vpa,
  payee,
}: {
  /** What to pay now, in paise: the order total, or the advance of a Pay on Delivery order. */
  amount: number
  shopName: string
  vpa: string
  payee: string | null
}) {
  const link = upiLink(vpa, payee, amount, orderUpiNote(null, shopName))
  const qr = useUpiQr(link)
  const pay = formatINR(amount)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <div className="grid h-[136px] w-[130px] shrink-0 place-items-center rounded border border-border bg-white">
          {qr.data && <img src={qr.data} alt={tp('pay.qrAlt', { amount: pay })} width={130} height={130} className="h-full w-full rounded object-contain" />}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-[22px]">
          <div className="flex flex-col gap-[3px]">
            <p className="text-xs leading-[14.5px] text-muted">{tp('checkout.payExactly')}</p>
            <p className="font-display text-[22px] font-semibold leading-[26.5px] tracking-[-0.5px]">{pay}</p>
          </div>
          <div className="flex flex-col gap-[3px]">
            <p className="text-sm leading-[14.5px] text-muted">{tp('checkout.toUpiId')}</p>
            <p className="break-all text-sm font-semibold leading-[17px]">{vpa}</p>
          </div>
        </div>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => copy(vpa)}
          className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-border-strong px-3 text-base font-medium"
        >
          <Ico name="copy" size={16} />
          {tp('pay.copyUpi')}
        </button>
        {link && (
          <a href={link} className="inline-flex min-h-11 flex-1 items-center justify-center whitespace-nowrap rounded-xl bg-primary px-3 text-base font-medium text-primary-fg active:bg-primary-active">
            {tp('checkout.openUpi')}
          </a>
        )}
      </div>
    </div>
  )
}
