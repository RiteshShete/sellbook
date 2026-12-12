import { Input, Textarea } from '../../../components/ui'
import { tp } from '../i18nPages'
import { Section } from './Section'
import { UseLocationButton } from './UseLocationButton'
import type { AddressInput, CheckoutErrors } from './validate'

interface Props {
  value: AddressInput
  errors: CheckoutErrors
  /** The note for the shop; leave out (with onNotes) where there is no order, such as the saved-address editor. */
  notes?: string
  onChange: (patch: Partial<AddressInput>) => void
  onNotes?: (v: string) => void
}

/**
 * A new delivery address (Figma 869:654): the contact card, then the address card with "Use my current location", the
 * house, the street and area, city and pincode, and the note for the shop. Every field has its own label and message.
 */
export function AddressForm({ value, errors, notes, onChange, onNotes }: Props) {
  return (
    <>
      <Section title={'Contact details'}>
        <Input
          label={tp('checkout.name')}
          autoComplete="name"
          value={value.name}
          onChange={(e) => onChange({ name: e.target.value })}
          error={errors.name}
        />
        <Input
          label={tp('checkout.phone')}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          value={value.phone}
          onChange={(e) => onChange({ phone: e.target.value })}
          error={errors.phone}
        />
      </Section>
      <Section title={'Address'}>
        <UseLocationButton
          onFill={(s) => onChange({ line2: s.area, city: s.city, pincode: s.pincode })}
        />
        <Input
          label={tp('checkout.line1')}
          autoComplete="address-line1"
          value={value.line1}
          onChange={(e) => onChange({ line1: e.target.value })}
          error={errors.line1}
        />
        <Input
          label={tp('checkout.line2')}
          autoComplete="address-line2"
          value={value.line2}
          onChange={(e) => onChange({ line2: e.target.value })}
        />
        <div className="grid grid-cols-2 gap-3">
          <Input
            label={tp('checkout.city')}
            autoComplete="address-level2"
            value={value.city}
            onChange={(e) => onChange({ city: e.target.value })}
            error={errors.city}
          />
          <Input
            label={tp('checkout.pincode')}
            inputMode="numeric"
            autoComplete="postal-code"
            value={value.pincode}
            onChange={(e) => onChange({ pincode: e.target.value })}
            error={errors.pincode}
          />
        </div>
        {onNotes && (
          <Textarea
            label={tp('checkout.notes')}
            value={notes ?? ''}
            maxLength={300}
            onChange={(e) => onNotes(e.target.value)}
            error={errors.notes}
          />
        )}
      </Section>
    </>
  )
}
