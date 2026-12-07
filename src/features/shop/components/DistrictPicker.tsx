import { useState } from 'react'
import { Input } from '../../../components/ui'
import { matchDistricts, type District } from '../deliveryAreas'

/** Type a few letters of a district (or state), tap the one you mean. Districts already in the list are not offered. */
export function DistrictPicker({
  districts,
  taken,
  onPick,
}: {
  districts: District[]
  taken: ReadonlySet<number>
  onPick: (d: District) => void
}) {
  const [query, setQuery] = useState('')
  const hits = matchDistricts(districts, query, taken)
  return (
    <div className="flex flex-col gap-2">
      <Input
        label="Add an area (district)"
        placeholder="Type Pune, Nagpur, Delhi…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoComplete="off"
      />
      {query.trim().length >= 2 && hits.length === 0 && (
        <p className="text-sm text-muted">No district found. Check the spelling, or it may be added already.</p>
      )}
      {hits.length > 0 && (
        <ul className="flex flex-col overflow-hidden rounded-xl border border-border">
          {hits.map((d) => (
            <li key={d.id} className="border-b border-border last:border-b-0">
              <button
                type="button"
                className="flex min-h-11 w-full items-center justify-between gap-2 bg-surface px-3 text-left active:bg-surface-2"
                onClick={() => {
                  onPick(d)
                  setQuery('')
                }}
              >
                <span className="font-medium">{d.name}</span>
                <span className="text-sm text-muted">{d.state}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
