import { useRef, type ReactNode } from 'react'
import { useFlipList } from '../../../lib/useFlipList'
import { sortByDue } from '../dueGroups'
import { useLeavingRows } from '../hooks/useLeavingRows'
import type { OrderListRow } from '../schemas'

/**
 * Order cards, one card per order, earliest due date first. No group headings: each card's own
 * due chip (Overdue, Due today, ...) already says it. Home (to make) and Delivery (to deliver)
 * share it. An order that leaves the list (marked ready, delivered) fades and collapses for a
 * moment instead of vanishing.
 */
export function OrderCardList({
  orders,
  renderItem,
  tinted = false,
  flat = false,
}: {
  orders: OrderListRow[]
  renderItem: (order: OrderListRow) => ReactNode
  /** Home's pale-yellow cards (open orders); Delivery keeps the plain surface. */
  tinted?: boolean
  /** Today's hand-over list (Figma): plain rows with only a bottom line, no card border or rounding. */
  flat?: boolean
}) {
  const leaving = useLeavingRows(orders)
  const leavingIds = new Set(leaving.map((o) => o.id))
  const rows = sortByDue([...orders, ...leaving])
  const list = useRef<HTMLUListElement>(null)
  useFlipList(list, rows.map((o) => o.id).join())
  const tone = flat
    ? '[&>li]:border-b [&>li]:border-border [&>li]:bg-surface'
    : tinted
      ? '[&>li]:rounded-2xl [&>li]:border [&>li]:border-order-card-border [&>li]:bg-order-card'
      : '[&>li]:rounded-2xl [&>li]:border [&>li]:border-border [&>li]:bg-surface'

  return (
    // Each <li> is its own card; the list's negative bottom margin cancels the last card's gap.
    <ul
      ref={list}
      className={`stagger-in -mb-3 flex flex-col lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-3 [&>li]:mb-3 [&>li]:overflow-hidden ${tone}`}
    >
      {rows.map((o) =>
        leavingIds.has(o.id) ? (
          <li key={o.id} aria-hidden inert className="row-out">
            <ul className="min-h-0 overflow-hidden">{renderItem(o)}</ul>
          </li>
        ) : (
          renderItem(o)
        ),
      )}
    </ul>
  )
}
