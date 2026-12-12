import { Ico } from '../components/Ico'
import { tp } from '../i18nPages'

/** Delivery or Pickup (Figma 869:654): two big choices side by side, the chosen one tinted with a dark edge. */
export function DeliveryToggle({
  options,
  value,
  onChange,
}: {
  options: ('delivery' | 'pickup')[]
  value: 'delivery' | 'pickup'
  onChange: (v: 'delivery' | 'pickup') => void
}) {
  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="mb-2.5 font-medium leading-[22px]">{tp('checkout.how')}</legend>
      <div className="flex gap-2">
        {options.map((f) => (
          <label
            key={f}
            className={`flex h-12 min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 focus-within:ring-2 focus-within:ring-teal ${value === f ? 'border-[1.5px] border-text bg-surface-2' : 'border border-border-strong'}`}
          >
            <input
              type="radio"
              name="fulfilment"
              className="sr-only"
              checked={value === f}
              onChange={() => onChange(f)}
            />
            <Ico name={f === 'delivery' ? 'truck' : 'storefront'} />
            {tp(f === 'delivery' ? 'checkout.delivery' : 'checkout.pickup')}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
