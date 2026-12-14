import { Plus, Trash2 } from 'lucide-react'
import { Button, Input } from '../../../components/ui'
import { MAX_DETAIL_ROWS, type DetailRow } from '../../shop/schemas'

/**
 * "Details" for any kind of shop: label + value rows (Fabric: Cotton, Material: Brass, Skin type: All) and the made-to-order days.
 * Parsing and limits live in shop/schemas.ts (parseDetailRows, parseLeadDays); this only edits the text.
 */
export function DetailsFields({
  rows,
  onRows,
  leadDays,
  onLeadDays,
  error,
}: {
  rows: DetailRow[]
  onRows: (rows: DetailRow[]) => void
  leadDays: string
  onLeadDays: (text: string) => void
  error?: string
}) {
  const set = (i: number, patch: Partial<DetailRow>) =>
    onRows(rows.map((r, n) => (n === i ? { ...r, ...patch } : r)))
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">Details (optional)</legend>
      <p className="text-xs text-muted">
        Anything a customer asks before buying, e.g. Fabric: Cotton, Material: Brass, Skin type: All, Size of the work: 12 x 16 in.
      </p>
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[1fr_1.4fr_auto] items-end gap-2">
          <Input label={i === 0 ? 'Name' : undefined} aria-label={`Detail ${i + 1} name`} maxLength={30} value={r.label} onChange={(e) => set(i, { label: e.target.value })} />
          <Input label={i === 0 ? 'Value' : undefined} aria-label={`Detail ${i + 1} value`} maxLength={200} value={r.value} onChange={(e) => set(i, { value: e.target.value })} />
          <button
            type="button"
            aria-label={`Remove detail ${i + 1}`}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-danger active:bg-surface-2"
            onClick={() => onRows(rows.filter((_, n) => n !== i))}
          >
            <Trash2 className="h-5 w-5" />
          </button>
        </div>
      ))}
      {rows.length < MAX_DETAIL_ROWS && (
        <Button type="button" variant="secondary" onClick={() => onRows([...rows, { label: '', value: '' }])}>
          <Plus className="h-4 w-4" /> Add a detail
        </Button>
      )}
      <Input
        label="Made to order: ready in (days, optional)"
        inputMode="numeric"
        placeholder="Ready stock"
        value={leadDays}
        onChange={(e) => onLeadDays(e.target.value)}
      />
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  )
}
