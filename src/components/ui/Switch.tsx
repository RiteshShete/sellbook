import { useId } from 'react'

export interface SwitchProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  /** Track colour when on: ink (default), lime (Publish) or red (Sold out). */
  tone?: 'primary' | 'lime' | 'danger'
  /** Label on the left, switch on the right, across the full width (card rows). */
  spread?: boolean
  /** Visible text when it differs from the accessible name (`label`). */
  text?: string
  /** Keep the label for screen readers only (a visible heading sits elsewhere). */
  hideLabel?: boolean
}

const TONE = {
  primary: 'peer-checked:bg-primary',
  lime: 'peer-checked:bg-lime',
  danger: 'peer-checked:bg-danger-deep after:bg-muted peer-checked:after:bg-white',
} as const

/** On/off toggle with a 44px touch target. */
export function Switch({
  label,
  checked,
  onChange,
  disabled = false,
  tone = 'primary',
  spread = false,
  text,
  hideLabel = false,
}: SwitchProps) {
  const id = useId()
  const track = (
    <span
      aria-hidden="true"
      className={`relative h-6 w-11 shrink-0 rounded-full bg-border-strong transition-colors ${TONE[tone]} peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-disabled:opacity-50 after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full ${tone === 'danger' ? '' : 'after:bg-white'} after:transition-transform peer-checked:after:translate-x-5`}
    />
  )
  const words = text ?? label
  return (
    <label
      htmlFor={id}
      className={`inline-flex min-h-11 cursor-pointer items-center gap-3 ${spread ? 'w-full flex-row-reverse justify-between' : ''}`}
    >
      <input
        id={id}
        type="checkbox"
        role="switch"
        aria-label={text ? label : undefined}
        className="peer sr-only"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      {track}
      <span className={hideLabel ? 'sr-only' : 'text-sm'}>{words}</span>
    </label>
  )
}
