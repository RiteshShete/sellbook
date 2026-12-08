import { AlertTriangle, Copy, MessageCircle, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useState } from 'react'
import { Button, ConfirmDialog, Modal, Skeleton, toast } from '../../../components/ui'
import type { OrderWithItems } from '../../orders/schemas'
import type { Settings } from '../../settings/schemas'
import { useBillImage, useBillLink } from '../hooks/useBills'
import { useCanWrite } from '../../plan/hooks/usePlan'
import { useShareBill } from '../hooks/useShareBill'
import {
  billShareText,
  billUpiLink,
  type BillState,
  billFileName,
  formatBillNo,
  isOutdated,
} from '../schemas'
import { BillRevisions } from './BillRevisions'
import { UpiNote } from './UpiNote'
import { ReceiptPrinter } from './ReceiptPrinter'
import { formatDateTime } from '../../../lib/dates'
import { toWaMeLink } from '../../../lib/phone'
import { formatINR } from '../../../lib/money'
import { isValidVpa, qrMode } from '../../../lib/upi'

interface Props {
  order: OrderWithItems
  settings: Settings
  state: BillState
  regenerating: boolean
  onRegenerate: () => void
}

export function BillReady({ order, settings, state, regenerating, onRegenerate }: Props) {
  // BillCard renders this only when at least one revision exists.
  const latest = state.bills[0]
  // A picture removed to save space is not downloaded: the bill can be made again instead.
  const purged = latest?.image_purged_at != null
  const image = useBillImage(purged ? null : (latest?.image_path ?? null))
  const link = useBillLink(purged ? null : (latest?.image_path ?? null))
  const share = useShareBill()
  // Making the picture again stores a file: off while the plan is read-only.
  const canWrite = useCanWrite()
  const [zoom, setZoom] = useState(false)
  const [confirmOld, setConfirmOld] = useState(false)
  const [revisionsOpen, setRevisionsOpen] = useState(false)
  if (!latest) return null

  const outdated = isOutdated(state)
  // The prefix the bill was printed with (B6), not today's Settings value.
  const prefix = order.bill_prefix ?? settings.bill_prefix
  const billNo = formatBillNo(prefix, latest.bill_no)
  const fileName = billFileName(prefix, latest.bill_no)
  const text = billShareText(order, settings, billNo, latest.total_at_generation)
  // The chat message carries a private 7-day link to the picture; the share sheet (no phone number) carries the picture itself.
  const chatText = billShareText(order, settings, billNo, latest.total_at_generation, link.data)
  const wa = order.customer_phone ? toWaMeLink(order.customer_phone, chatText) : null
  // The dynamic QR on this bill pays this link (null: uploaded/no QR, or the order is paid).
  const upiLink = billUpiLink(order, settings, billNo, latest.total_at_generation)
  const alt = upiLink
    ? `Bill ${billNo}, scan to pay ${formatINR(latest.total_at_generation)}`
    : `Bill ${billNo}`

  // A UPI ID without a payee name keeps bills on the uploaded QR: say so, with the way out.
  const needsPayee = qrMode(settings) !== 'dynamic' && isValidVpa((settings.upi_id ?? '').trim())

  const copyLink = () => {
    if (!upiLink) return
    navigator.clipboard.writeText(upiLink).then(
      () => toast.success('UPI payment link copied'),
      () => toast.error('Could not copy the link. Long-press the bill and share it instead.'),
    )
  }

  // One tap: straight into the customer's WhatsApp chat with the payment message, UPI link and bill link.
  // Without a phone number on the order, the share sheet takes the picture and the message instead.
  const sendBill = () => {
    if (wa) window.open(wa, '_blank', 'noreferrer')
    else if (image.blob) share({ blob: image.blob, fileName, title: `Bill ${billNo}`, text })
  }

  return (
    <>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-semibold">Bill {billNo}</h2>
        <span className="text-sm text-muted">
          Rev {latest.revision} · {formatDateTime(latest.generated_at)}
        </span>
      </div>

      {outdated && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-2xl bg-ochre p-3 text-sm text-text"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Outdated: items, discount or total changed after this bill was made.</span>
        </div>
      )}

      {purged ? (
        // No picture to print out: say why, and the button below makes it again.
        <p role="status" className="rounded-2xl bg-surface-2 p-4 text-sm text-muted">
          The picture of this bill was removed to save space. Make it again to share it. The bill number stays the
          same.
        </p>
      ) : (
        <ReceiptPrinter playKey={latest.id}>
          <button
            type="button"
            className="block w-full"
            onClick={() => setZoom(true)}
            aria-label="View bill"
            disabled={!image.url}
          >
            {image.url ? (
              <img src={image.url} alt={alt} className="w-full" />
            ) : image.error ? (
              <p className="p-4 text-sm text-danger">{image.error.message}</p>
            ) : (
              <Skeleton className="h-72 w-full" />
            )}
          </button>
        </ReceiptPrinter>
      )}

      {(outdated || purged) && (
        <Button block disabled={regenerating || !canWrite} onClick={onRegenerate}>
          {regenerating ? 'Making bill…' : 'Regenerate bill'}
        </Button>
      )}
      <Button
        block
        variant={outdated ? 'secondary' : 'primary'}
        disabled={!image.blob || regenerating || (wa !== null && link.isLoading)}
        onClick={() => (outdated ? setConfirmOld(true) : sendBill())}
      >
        <MessageCircle className="h-5 w-5" /> Send bill + payment message
      </Button>
      <div className="flex flex-wrap gap-2">
        {!outdated && !purged && (
          // Settings (QR mode, payee, UPI ID) are not part of the outdated check, so a bill made
          // before they changed can be remade on purpose: same bill number, next revision.
          <Button variant="secondary" disabled={regenerating || !canWrite} onClick={onRegenerate}>
            <RefreshCw className="h-5 w-5" /> {regenerating ? 'Making bill…' : 'Regenerate bill'}
          </Button>
        )}
        {upiLink && !outdated && (
          <Button variant="secondary" onClick={copyLink}>
            <Copy className="h-5 w-5" /> Copy UPI payment link
          </Button>
        )}
        <Button variant="ghost" className="ml-auto" onClick={() => setRevisionsOpen(true)}>
          Revisions ({state.bills.length})
        </Button>
      </div>
      {upiLink && <UpiNote />}
      {needsPayee && (
        <p className="text-sm text-muted">
          This bill uses your uploaded QR. Add a payee name in{' '}
          <Link to="/settings" className="font-medium underline underline-offset-4">
            Settings
          </Link>{' '}
          for a QR that pays the exact amount, then regenerate.
        </p>
      )}

      <Modal open={zoom} onClose={() => setZoom(false)} title={`Bill ${billNo}`}>
        {image.url && <img src={image.url} alt={alt} className="w-full" />}
      </Modal>
      <ConfirmDialog
        open={confirmOld}
        title="Share the outdated bill?"
        message={`It shows the old amount. Regenerate first to share the current order.`}
        confirmLabel="Share anyway"
        onCancel={() => setConfirmOld(false)}
        onConfirm={() => {
          setConfirmOld(false)
          sendBill() // still inside the tap, so the share sheet is allowed
        }}
      />
      <BillRevisions
        open={revisionsOpen}
        onClose={() => setRevisionsOpen(false)}
        bills={state.bills}
        billNo={billNo}
        fileName={fileName}
      />
    </>
  )
}
