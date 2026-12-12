import { formatINR } from '../../../lib/money'
import { Ico } from '../components/Ico'
import { tp } from '../i18nPages'

type Method = 'upi' | 'cod' | 'online'

const TITLE: Record<Method, Parameters<typeof tp>[0]> = {
  upi: 'checkout.payUpi',
  online: 'checkout.payOnline',
  cod: 'checkout.payCod',
}
// shortcut: English only and kept here (not in i18n.ts) so these texts stay out of the shell every shop page downloads.
const SUB: Partial<Record<Method, string>> = {
  upi: 'Scan or pay to our UPI ID',
  online: 'Confirmed automatically',
}

/** How to pay (Figma 869:762): one rounded card per way the shop takes, a radio on the right. */
export function PaymentMethods({
  methods,
  value,
  onChange,
  error,
  advance,
}: {
  methods: Method[]
  value: Method
  onChange: (m: Method) => void
  error?: string
  /** Pay on delivery with an advance: the shop's percent and what it comes to for this order. */
  advance?: { percent: number; amount: number }
}) {
  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="mb-2.5 pt-2 font-semibold leading-6">{'Payment'}</legend>
      {methods.map((m) => {
        const sub = m === 'cod' && advance ? `Pay ${advance.percent}% (${formatINR(advance.amount)}) now by UPI, the rest on delivery` : SUB[m]
        return (
          <label
            key={m}
            className="flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-2 focus-within:ring-2 focus-within:ring-teal"
          >
            <input
              type="radio"
              name="method"
              className="sr-only"
              checked={value === m}
              onChange={() => onChange(m)}
            />
            <span className="flex min-w-0 items-center gap-3">
              <Ico name={m === 'cod' ? 'handbag' : 'qr'} />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold">
                  {tp(TITLE[m])}
                  {m === 'upi' && (
                    <span className="rounded-md bg-success px-1 py-1 text-xs font-medium leading-[13px] text-on-success">
                      Recommended
                    </span>
                  )}
                </span>
                {sub && <span className="text-xs leading-[15.5px] text-body">{sub}</span>}
              </span>
            </span>
            <Ico name={value === m ? 'radio-on' : 'radio-off'} />
          </label>
        )
      })}
      {value === 'cod' && advance && (
        <p className="px-1 text-sm text-muted">
          After you place the order you pay {formatINR(advance.amount)} by UPI first. You pay the rest when you receive it.
        </p>
      )}
      {value === 'upi' && (
        <p className="px-1 text-sm text-muted">
          You will see the QR code and the UPI ID right after you place the order.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  )
}
