import { parseMoneyInput, type Paise } from '../../lib/money'
import { normalizeSearch } from '../../lib/search'

export interface District {
  id: number
  name: string
  state: string
}

/** One row of the owner's list while it is being edited: amounts are what was typed. */
export interface AreaDraft {
  districtId: number
  name: string
  state: string
  fee: string
  freeAbove: string
}

export interface AreaPayload {
  district_id: number
  fee: Paise
  free_above: Paise | null
}

export const MAX_AREAS = 150
const MAX_FEE: Paise = 500_000

/** Districts whose name or state contains every typed word (2+ letters), not yet in the list, best matches first. */
export function matchDistricts(all: District[], query: string, taken: ReadonlySet<number>, limit = 8): District[] {
  const words = normalizeSearch(query).split(/\s+/).filter(Boolean)
  if (words.join('').length < 2) return []
  const hits = all.filter((d) => {
    if (taken.has(d.id)) return false
    const hay = normalizeSearch(`${d.name} ${d.state}`)
    return words.every((w) => hay.includes(w))
  })
  const first = normalizeSearch(query)
  const rank = (d: District) => (normalizeSearch(d.name).startsWith(first) ? 0 : 1)
  return hits.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name)).slice(0, limit)
}

export interface AreasCheck {
  /** Problem per district id (shown under that row). */
  rows: Record<number, string>
  /** A problem with the list as a whole. */
  list: string | null
  payload: AreaPayload[]
}

/** Turns the typed rows into what is saved, or says what is wrong. An empty free-above means "never free in this area". */
export function checkAreas(drafts: AreaDraft[], deliverElsewhere: boolean): AreasCheck {
  const rows: Record<number, string> = {}
  const payload: AreaPayload[] = []
  for (const d of drafts) {
    const fee = d.fee.trim() === '' ? 0 : parseMoneyInput(d.fee)
    const free = d.freeAbove.trim() === '' ? null : parseMoneyInput(d.freeAbove)
    if (fee === null || fee > MAX_FEE) rows[d.districtId] = 'Enter a charge from ₹0 to ₹5,000'
    else if (free === null && d.freeAbove.trim() !== '') rows[d.districtId] = 'Enter an amount, or leave it empty'
    else if (free !== null && free <= 0) rows[d.districtId] = 'Free delivery must start above ₹0'
    else payload.push({ district_id: d.districtId, fee, free_above: free })
  }
  const list =
    drafts.length > MAX_AREAS
      ? `Up to ${MAX_AREAS} areas`
      : !deliverElsewhere && drafts.length === 0
        ? 'Add at least one area, or deliver everywhere else too'
        : null
  return { rows, list, payload }
}
