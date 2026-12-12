import { Input, Textarea } from '../../../components/ui'
import { TickBox } from '../components/TickBox'
import { tp } from '../i18nPages'
import { AddressForm } from './AddressForm'
import { AddressPicker } from './AddressPicker'
import type { SavedAddress } from './addressText'
import { DeliveryToggle } from './DeliveryToggle'
import { Section } from './Section'
import type { AddressInput, CheckoutErrors } from './validate'

interface Props {
  fulfilments: ('delivery' | 'pickup')[]
  fulfilment: 'delivery' | 'pickup'
  onFulfilment: (f: 'delivery' | 'pickup') => void
  pickupAddress: string | null
  saved: SavedAddress[]
  addressId: string | null
  onAddressChoice: (id: string | null) => void
  address: AddressInput
  onAddress: (patch: Partial<AddressInput>) => void
  notes: string
  onNotes: (v: string) => void
  remember: boolean
  onRemember: (v: boolean) => void
  date: string
  onDate: (v: string) => void
  range: { min: string; max: string }
  earliest: string
  errors: CheckoutErrors
  /** The shop does not deliver to the pincode typed: said here, not only on the next step. */
  notice: string | null
  onContinue: () => void
}

/** Step 2 (Figma 869:654): delivery or pickup, who and where, when, and "Continue to payment". */
export function DetailsStep(p: Props) {
  const newAddress = p.fulfilment === 'delivery' && p.addressId === null
  return (
    <>
      {p.fulfilments.length > 1 && (
        <DeliveryToggle options={p.fulfilments} value={p.fulfilment} onChange={p.onFulfilment} />
      )}
      {p.fulfilment === 'pickup' && p.pickupAddress && (
        <p className="text-sm text-muted">{tp('checkout.pickupAt', { address: p.pickupAddress })}</p>
      )}
      {p.fulfilment === 'delivery' && p.saved.length > 0 && (
        <AddressPicker saved={p.saved} value={p.addressId} onChange={p.onAddressChoice} />
      )}
      {newAddress ? (
        <AddressForm
          value={p.address}
          errors={p.errors}
          notes={p.notes}
          onChange={p.onAddress}
          onNotes={p.onNotes}
        />
      ) : (
        <Section title={'Note'}>
          <Textarea
            label={tp('checkout.notes')}
            value={p.notes}
            maxLength={300}
            onChange={(e) => p.onNotes(e.target.value)}
            error={p.errors.notes}
          />
        </Section>
      )}
      {p.notice && (
        <p role="alert" className="text-sm text-danger-ink">
          {p.notice}
        </p>
      )}
      <Section title={'When'}>
        <Input
          label={tp('checkout.date')}
          type="date"
          min={p.range.min}
          max={p.range.max}
          value={p.date}
          onChange={(e) => p.onDate(e.target.value)}
          error={p.errors.date}
        />
        <p className="-mt-1 text-sm text-muted">{tp('checkout.earliest', { date: p.earliest })}</p>
      </Section>
      {newAddress && (
        <TickBox checked={p.remember} onChange={p.onRemember}>
          {tp('checkout.saveAddress')}
        </TickBox>
      )}
      <button
        type="button"
        onClick={p.onContinue}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-fg active:bg-primary-active"
      >
        {'Continue to payment'}
      </button>
    </>
  )
}
