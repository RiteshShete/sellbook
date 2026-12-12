import { useQuery } from '@tanstack/react-query'
import { Copy, Smartphone } from 'lucide-react'
import { Button, toast } from '../../../components/ui'
import { formatINR, paiseToDecimalString } from '../../../lib/money'
import { upiQrDataUrl } from '../../../lib/qrImage'
import { queryKeys } from '../../../lib/queryKeys'
import { buildUpiUri } from '../../../lib/upi'
import { tp } from '../i18nPages'

export function copy(text: string) {
  navigator.clipboard.writeText(text).then(() => toast.success(tp('order.copied')), () => toast.error(tp('order.copyFailed')))
}

/** The UPI deep link for exactly this amount, or null when it cannot be built (then the manual way is shown). */
export function upiLink(vpa: string, payee: string | null, amount: number, note: string): string | null {
  if (payee === null) return null
  try {
    return buildUpiUri({ vpa, payeeName: payee, amount, note })
  } catch {
    return null
  }
}

/**
 * Where to pay: the payee, the "Pay with a UPI app" link, copy-the-UPI-ID and copy-the-amount (always work, even when a UPI
 * app refuses a prefilled link) and the QR. Used on the payment step before the order is placed and on the order page after.
 */
export function useUpiQr(link: string | null) {
  return useQuery({ queryKey: queryKeys.upiQr(link ?? ''), queryFn: () => upiQrDataUrl(link ?? ''), enabled: link !== null, staleTime: Infinity })
}

export function UpiPayBlock({ amount, vpa, payee, note }: { amount: number; vpa: string; payee: string | null; note: string }) {
  const link = upiLink(vpa, payee, amount, note)
  const qr = useUpiQr(link)
  return (
    <>
      {payee && <p className="text-sm text-muted">{tp('pay.to', { payee })}</p>}
      {link && (
        <a href={link} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-4 font-medium text-primary-fg">
          <Smartphone className="h-5 w-5" aria-hidden /> {tp('pay.upiApp')}
        </a>
      )}
      <Button variant="secondary" onClick={() => copy(vpa)}>
        <Copy className="h-5 w-5" /> {tp('pay.copyUpi')}: {vpa}
      </Button>
      <Button variant="secondary" onClick={() => copy(paiseToDecimalString(amount))}>
        <Copy className="h-5 w-5" /> {tp('pay.copyAmount')}
      </Button>
      {qr.data && (
        <figure className="flex flex-col items-center gap-1">
          <img src={qr.data} alt={tp('pay.qrAlt', { amount: formatINR(amount) })} width={200} height={200} className="rounded-xl border border-border bg-white" />
          <figcaption className="text-sm text-muted">{tp('pay.qrHint')}</figcaption>
        </figure>
      )}
    </>
  )
}
