import { useState } from 'react'
import { Button, ConfirmDialog, EmptyState, ErrorState, Skeleton } from '../../../components/ui'
import { formatDateTime } from '../../../lib/dates'
import type { DeletionRequest } from '../adminApi'
import { useDeletionRequests, useProcessDeletion } from '../useAdmin'

/** Days since the request, so a late one stands out (the Rules set a deadline; check it, see docs/ACCOUNT_ERASURE.md). */
function waiting(r: DeletionRequest): number {
  return Math.max(0, Math.floor((Date.now() - new Date(r.requested_at).getTime()) / 86_400_000))
}

export function DeletionRequests() {
  const list = useDeletionRequests()
  const [target, setTarget] = useState<DeletionRequest | null>(null)
  const erase = useProcessDeletion()
  if (list.isPending) return <Skeleton className="h-20 w-full" />
  if (list.isError) return <ErrorState error={list.error} onRetry={() => void list.refetch()} />
  if (list.data.length === 0)
    return <EmptyState title="No deletion requests" description="Nobody has asked to be deleted." />
  return (
    <>
      <ul className="flex flex-col gap-3">
        {list.data.map((r) => (
          <li key={r.user_id} className="rounded-2xl border border-border bg-surface p-4">
            <p className="font-medium">{r.shop_name || r.contact || 'Unknown account'}</p>
            <p className="text-sm text-muted">
              {r.kind === 'customer' ? 'Customer' : 'Shop owner'} · asked {formatDateTime(r.requested_at)} ·{' '}
              {waiting(r)} {waiting(r) === 1 ? 'day' : 'days'} ago
            </p>
            {r.kind === 'customer' ? (
              <Button className="mt-3" variant="secondary" onClick={() => setTarget(r)}>
                Erase this customer
              </Button>
            ) : (
              <p className="mt-2 text-sm">
                Shop accounts are erased by hand (docs/ACCOUNT_ERASURE.md), because bills and pictures live in Storage.
              </p>
            )}
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={target !== null}
        title="Erase this customer?"
        message="Their account and saved addresses are deleted for good. The shops keep their orders, without the customer's name, phone and address. This cannot be undone."
        confirmLabel="Erase"
        busy={erase.isPending}
        onCancel={() => setTarget(null)}
        onConfirm={() => target && erase.mutate(target.user_id, { onSettled: () => setTarget(null) })}
      />
    </>
  )
}
