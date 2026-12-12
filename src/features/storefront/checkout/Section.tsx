import type { ReactNode } from 'react'

/** A heading and its rounded card (Figma 869:654, "Contact details", "Address"...). */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5" aria-label={title}>
      <h2 className="pt-2 font-semibold leading-6">{title}</h2>
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-3">
        {children}
      </div>
    </section>
  )
}
