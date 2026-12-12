import { tp } from '../i18nPages'

export interface Summary {
  name: string
  mode: 'delivery' | 'pickup'
  address: string
  phone: string
}

/** "Order Details" (Figma 869:762): who it is for, how it gets to them, where, and the number. */
export function OrderDetails({ summary }: { summary: Summary }) {
  return (
    <section className="flex flex-col gap-2.5" aria-label={'Order Details'}>
      <h2 className="font-medium leading-[22px]">{'Order Details'}</h2>
      <div className="flex flex-col gap-1 break-words rounded-2xl border border-border bg-surface p-3 leading-6">
        <p className="font-medium">{summary.name}</p>
        <p className="text-muted">
          {'Delivery Mode:'}{' '}
          <span className="font-medium">
            {tp(summary.mode === 'delivery' ? 'checkout.delivery' : 'checkout.pickup')}
          </span>
        </p>
        {summary.address && <p className="text-muted">{summary.address}</p>}
        <p className="text-muted">
          <span className="font-bold text-text">{'Mobile'}</span>: {summary.phone}
        </p>
      </div>
    </section>
  )
}
