import { useState } from 'react'
import { Input } from '../../../components/ui'

const HEX = /^#[0-9a-fA-F]{6}$/

/** One colour: a picker and a hex box that stay in step. The hex box only passes on a complete #rrggbb. */
export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (hex: string) => void
}) {
  const [text, setText] = useState(value)
  const [seen, setSeen] = useState(value)
  // The value changed from outside (a starter was chosen, or the picker moved): show it. Done while rendering, not in an effect.
  if (value !== seen) {
    setSeen(value)
    setText(value)
  }
  const invalid = text !== '' && !HEX.test(text)

  return (
    <div className="flex items-end gap-3">
      <div className="min-w-0 flex-1">
        <Input
          label={label}
          value={text}
          maxLength={7}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          error={invalid ? 'Use a colour like #1a2b3c' : undefined}
          onChange={(e) => {
            const next = e.target.value.trim()
            setText(next)
            if (HEX.test(next)) onChange(next.toLowerCase())
          }}
        />
      </div>
      <input
        type="color"
        aria-label={`${label}: pick a colour`}
        value={value}
        onChange={(e) => onChange(e.target.value.toLowerCase())}
        className="h-11 w-14 shrink-0 cursor-pointer rounded-xl border border-border-strong bg-surface p-1"
      />
    </div>
  )
}
