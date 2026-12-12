import type { Paise } from '../../../lib/money'

/**
 * The part of a Pay on delivery order paid by UPI first: percent of the total, rounded UP to whole rupees, never more than
 * the total. Same rule as `app_private.advance_for` in the database, which is the authority (this only previews it).
 */
export function advanceFor(total: Paise, percent: number): Paise {
  if (percent <= 0 || total <= 0) return 0
  const rupees = Math.floor((total * percent + 9999) / 10000)
  return Math.min(total, rupees * 100)
}
