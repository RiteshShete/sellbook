import { Ico } from '../components/Ico'
import { tp } from '../i18nPages'
import { addressLine, type SavedAddress } from './addressText'

/** Saved addresses as radio cards, plus "use a new address" (null). */
export function AddressPicker({
  saved,
  value,
  onChange,
}: {
  saved: SavedAddress[]
  value: string | null
  onChange: (id: string | null) => void
}) {
  const card = (on: boolean) =>
    `flex min-h-12 cursor-pointer items-start justify-between gap-3 rounded-xl border px-4 py-3 focus-within:ring-2 focus-within:ring-teal ${on ? 'border-text bg-surface-2' : 'border-border-strong bg-surface'}`
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 font-semibold leading-6">{tp('checkout.savedAddresses')}</legend>
      {saved.map((a) => (
        <label key={a.id} className={card(value === a.id)}>
          <input
            type="radio"
            name="address"
            className="sr-only"
            checked={value === a.id}
            onChange={() => onChange(a.id)}
          />
          <span className="min-w-0 break-words">
            <span className="font-medium">{a.name}</span>
            <span className="block text-sm text-muted">{addressLine(a)}</span>
          </span>
          <Ico name={value === a.id ? 'radio-on' : 'radio-off'} />
        </label>
      ))}
      <label className={`${card(value === null)} items-center`}>
        <input
          type="radio"
          name="address"
          className="sr-only"
          checked={value === null}
          onChange={() => onChange(null)}
        />
        {tp('checkout.newAddress')}
        <Ico name={value === null ? 'radio-on' : 'radio-off'} />
      </label>
    </fieldset>
  )
}
