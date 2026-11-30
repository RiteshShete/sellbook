import { useState } from 'react'
import { EmptyState, ErrorState, Input, Skeleton, Switch } from '../../../components/ui'
import { stuckAt } from '../adminApi'
import { useAdminProgress, useAdminShops } from '../useAdmin'
import { ShopRow } from './ShopRow'

/** Every shop with its plan; search by email, mobile or shop name. */
export function ShopsSection() {
  const [query, setQuery] = useState('')
  const shops = useAdminShops(query)
  const progress = useAdminProgress()
  const [onlyStuck, setOnlyStuck] = useState(false)
  const byOwner = new Map((progress.data ?? []).map((p) => [p.owner_id, p]))
  const rows = (shops.data ?? []).filter((s) => {
    const p = byOwner.get(s.owner_id)
    return !onlyStuck || (p !== undefined && stuckAt(p) !== null)
  })
  return (
    <div className="flex flex-col gap-3">
      <Input
        label="Search shops"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Email, mobile or shop name"
      />
      <Switch label="Only shops that are not set up yet" checked={onlyStuck} onChange={setOnlyStuck} />
      {shops.isPending ? (
        <div role="status" aria-label="Loading">
          <Skeleton className="h-32 w-full" />
        </div>
      ) : shops.isError ? (
        <ErrorState error={shops.error} onRetry={() => void shops.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title="No shops found" description={query ? 'Try a different search.' : undefined} />
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((s) => (
            <ShopRow key={s.owner_id} shop={s} progress={byOwner.get(s.owner_id)} />
          ))}
        </ul>
      )}
    </div>
  )
}
