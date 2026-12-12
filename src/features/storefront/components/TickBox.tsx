import type { ReactNode } from 'react'
import { Ico } from './Ico'

/** A tick box drawn as designed (Figma 869:654): a small rounded square, filled with the shop colour when ticked. */
export function TickBox({
  checked,
  onChange,
  children,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  children: ReactNode
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium leading-[18px] text-muted">
      <input
        type="checkbox"
        className="peer sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span
        aria-hidden
        className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[4px] border border-border-strong text-transparent peer-checked:border-teal peer-checked:bg-teal peer-checked:text-on-accent peer-focus-visible:ring-2 peer-focus-visible:ring-teal peer-focus-visible:ring-offset-1"
      >
        <Ico name="check" size={14} />
      </span>
      {children}
    </label>
  )
}
