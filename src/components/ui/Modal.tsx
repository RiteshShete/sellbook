import { X } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { useSheetDrag } from './useSheetDrag'

export interface ModalProps {
  open: boolean
  onClose: () => void
  title: string
  /** The visible heading when it should differ from the dialog's accessible name (e.g. "Payment" for "Payment · #64"). */
  heading?: string
  children: ReactNode
  /** 'center' = dialog, 'bottom' = bottom sheet */
  placement?: 'center' | 'bottom'
  /** Bottom sheet only: a drag handle instead of the title bar (the title still names the dialog for screen readers). */
  grabber?: boolean
}

/**
 * Accessible overlay. Closes on Escape and backdrop tap; locks page scroll behind it (iOS drags
 * the page otherwise) and moves focus into the dialog, returning it on close.
 */
export function Modal({
  open,
  onClose,
  title,
  heading,
  children,
  placement = 'center',
  grabber = false,
}: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const backdropRef = useRef<HTMLDivElement>(null)
  const handleRef = useRef<HTMLDivElement>(null)
  useSheetDrag(open && placement === 'bottom', dialogRef, handleRef, backdropRef, onClose)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key !== 'Tab' || !dialogRef.current) return
      // Focus trap: Tab / Shift+Tab wrap inside the dialog instead of reaching the page behind.
      const items = [
        ...dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ]
      const first = items[0]
      const last = items[items.length - 1]
      if (!first || !last) return
      const active = document.activeElement
      if (e.shiftKey && (active === first || active === dialogRef.current)) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogRef.current?.focus()
    return () => {
      document.body.style.overflow = overflow
      opener?.focus()
    }
  }, [open])

  if (!open) return null
  const bottom = placement === 'bottom'
  return (
    <div
      ref={backdropRef}
      className={`modal-backdrop fixed inset-0 z-50 flex bg-black/40 ${grabber ? 'backdrop-blur-[3px]' : ''} ${bottom ? 'items-end' : 'items-center justify-center p-4'}`}
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`${bottom ? 'modal-sheet' : 'modal-dialog'} w-full min-w-0 bg-surface outline-none text-text ${bottom ? `${grabber ? 'max-h-[92dvh]' : 'max-h-[85dvh]'} overflow-y-auto rounded-t-3xl pb-[env(safe-area-inset-bottom)]` : 'max-w-sm rounded-3xl'}`}
      >
        {grabber ? (
          <div ref={handleRef} className="flex justify-center py-3" aria-hidden>
            <div className="h-[5px] w-[82px] rounded-full bg-muted" />
          </div>
        ) : (
          <div
            ref={handleRef}
            className="flex items-center justify-between gap-2 border-b border-border px-4 py-3"
          >
            <h2 className="text-lg font-semibold">{heading ?? title}</h2>
            <button
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="-mr-2 flex min-h-11 min-w-11 items-center justify-center text-muted"
            >
              <X className="h-6 w-6" aria-hidden />
            </button>
          </div>
        )}
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}
