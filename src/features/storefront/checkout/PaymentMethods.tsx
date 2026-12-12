import type { ReactNode } from 'react'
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

/**
 * How to pay (Figma 869:762): one rounded card per way the shop takes, a radio on the right. The chosen card grows to hold
 * its details (`detail`: the UPI QR and buttons); the others stay one small row.
 */
export function PaymentMethods({
  methods,
  value,
  onChange,
  error,
  detail,
}: {
  methods: Method[]
  value: Method
  onChange: (m: Method) => void
  error?: string
  /** Shown inside the chosen method's card, under its row. */
  detail?: ReactNode
}) {
  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="mb-2.5 pt-2 font-semibold leading-6">{'Payment'}</legend>
      {methods.map((m) => {
        const sub = SUB[m]
        const open = value === m && detail
        return (
          <div key={m} className="flex flex-col gap-3 rounded-2xl border border-border bg-surface px-4 py-3 focus-within:ring-2 focus-within:ring-teal">
            <label className="flex min-h-8 cursor-pointer items-center justify-between gap-3">
              <input type="radio" name="method" className="sr-only" checked={value === m} onChange={() => onChange(m)} />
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
            {open ? detail : null}
          </div>
        )
      })}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  )
}
