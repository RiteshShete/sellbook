import { Check, Circle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CHECKLIST_ROWS, missingForPublish, type ChecklistInput } from '../checklist'
import { MISSING_TEXT } from '../schemas'

/**
 * Until the shop has been published: what is still needed, each row with a link to where it is fixed.
 * It gets everything already loaded (the screen waits for it, so the checklist never pops in above the Publish switch).
 */
export function SetupChecklist({ input }: { input: ChecklistInput }) {
  const missing = new Set(missingForPublish(input))
  const done = CHECKLIST_ROWS.length - missing.size

  return (
    <section
      aria-labelledby="setup-checklist"
      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="setup-checklist" className="font-display text-xl">
          Set up your shop
        </h2>
        <p className="text-sm text-muted tabular-nums">
          {done} of {CHECKLIST_ROWS.length} done
        </p>
      </div>
      <ul className="flex flex-col gap-3">
        {CHECKLIST_ROWS.map((r) => {
          const todo = missing.has(r.item)
          return (
            <li key={r.item} className="flex items-start gap-3">
              {todo ? (
                <Circle className="mt-0.5 h-5 w-5 shrink-0 text-muted" aria-hidden />
              ) : (
                <Check className="mt-0.5 h-5 w-5 shrink-0 text-success-ink" aria-hidden />
              )}
              <div className="min-w-0">
                <p className="font-medium">
                  {r.label}
                  <span className="sr-only">{todo ? ': still to do' : ': done'}</span>
                </p>
                {todo && (
                  <p className="text-sm text-muted">
                    {MISSING_TEXT[r.item]}{' '}
                    {r.fix && (
                      <Link
                        to={r.fix.to}
                        className="font-medium text-text underline underline-offset-4"
                      >
                        {r.fix.label}
                      </Link>
                    )}
                  </p>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
