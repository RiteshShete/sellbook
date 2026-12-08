import type { ReactNode } from 'react'
import ventTexture from '../../../assets/receipt-vent.png'

/**
 * Shows a bill like a printed receipt: a printer slot with the paper sliding out of it
 * (zigzag torn edge, soft shadow). `playKey` replays the animation, e.g. when a new revision is made.
 * Sizes follow Figma 843:455: slot 26 px high with a 9 px inset edge, paper 16 px in from the slot, 9 px under it.
 */
export function ReceiptPrinter({ playKey, children }: { playKey: string; children: ReactNode }) {
  return (
    <div className="rounded-3xl bg-printer-body px-3 pt-4 pb-5">
      {/* The vent. z-10 keeps it above the paper so the paper looks like it comes from inside. */}
      <div
        aria-hidden="true"
        className="relative z-10 h-[26px] rounded-full bg-cover shadow-[inset_0_-9px_0_0_var(--printer-edge)]"
        style={{ backgroundImage: `url(${ventTexture})` }}
      />
      <div className="mx-4 -mt-[9px] overflow-hidden">
        <div key={playKey} className="receipt-paper receipt-edge">
          {children}
        </div>
      </div>
    </div>
  )
}
