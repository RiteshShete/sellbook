import { Package, ReceiptText, Tag, type LucideIcon } from 'lucide-react'
import { useState } from 'react'
import { Page } from '../../app/Page'
import { Button, EmptyState, ErrorState, Skeleton, UnderlineTabs } from '../../components/ui'
import { dayLabel, formatTime, isoDay } from '../../lib/dates'
import { formatINR } from '../../lib/money'
import type { TrashRow, TrashTab } from './api/trashApi'
import { useCanWrite } from '../plan/hooks/usePlan'
import { useRestore, useTrashList } from './hooks/useTrash'

const TABS: { value: TrashTab; label: string }[] = [
  { value: 'orders', label: 'Orders' },
  { value: 'products', label: 'Products' },
  { value: 'variants', label: 'Variants' },
  { value: 'categories', label: 'Categories' },
]

const ICONS: Record<TrashTab, LucideIcon> = { orders: ReceiptText, products: Package, variants: Tag, categories: Tag }

/** Newest first, as the list arrives; one group per IST day. */
function byDay(rows: TrashRow[]): { day: string; rows: TrashRow[] }[] {
  const groups: { day: string; rows: TrashRow[] }[] = []
  for (const row of rows) {
    const day = isoDay(row.deleted_at)
    const last = groups.at(-1)
    if (last?.day === day) last.rows.push(row)
    else groups.push({ day, rows: [row] })
  }
  return groups
}

/** Soft-deleted items. Nothing is ever hard-deleted from here (requirement 7). */
export function TrashPage() {
  const [tab, setTab] = useState<TrashTab>('orders')
  const list = useTrashList(tab)
  const restore = useRestore()
  const canWrite = useCanWrite()
  const Icon = ICONS[tab]

  return (
    <Page title="Trash" back="/more">
      <div className="flex flex-col gap-3">
        <UnderlineTabs label="Trash type" options={TABS} value={tab} onChange={setTab} />
        {list.isPending ? (
          <div className="flex flex-col gap-2" role="status" aria-label="Loading">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : list.data.length === 0 ? (
          <EmptyState title="Trash is empty" description="Things you remove show up here." />
        ) : (
          byDay(list.data).map((g) => (
            <section key={g.day} aria-label={dayLabel(g.day)} className="flex flex-col gap-2.5">
              <h2 className="text-sm font-medium text-muted">{dayLabel(g.day)}</h2>
              <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
                {g.rows.map((row) => (
                  <li key={row.id} className="flex flex-col gap-1.5 p-3">
                    <div className="flex items-center gap-3">
                      <Icon className="h-5 w-5 shrink-0 text-muted" aria-hidden />
                      <p className="min-w-0 flex-1 truncate font-medium">{row.title}</p>
                      <p className="shrink-0 text-sm text-muted">{formatTime(row.deleted_at)}</p>
                    </div>
                    {tab !== 'orders' && row.detail && <p className="truncate pl-8 text-sm text-muted">{row.detail}</p>}
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xl font-bold tabular-nums">{row.amount !== null && formatINR(row.amount)}</p>
                      <Button
                        variant="secondary"
                        className="w-[133px]"
                        disabled={restore.isPending || !canWrite}
                        onClick={() => restore.mutate({ tab, row })}
                      >
                        Restore
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </Page>
  )
}
