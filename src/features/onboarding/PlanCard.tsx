import { Link } from 'react-router-dom'
import { usePlan } from '../plan/hooks/usePlan'
import { useOnbLang } from './i18n'
import { planLines } from './planLines'

/** What the plan allows, in two plain lines, with a way to see the plans. */
export function PlanCard() {
  const plan = usePlan().data
  const { t } = useOnbLang()
  const lines = plan ? planLines(plan, new Date(), t) : null
  if (!lines) return null
  return (
    <section
      aria-label={t('plan.title')}
      className="flex flex-col gap-1 rounded-2xl border border-border bg-surface p-4"
    >
      <h2 className="font-display text-xl">{t('plan.title')}</h2>
      <p className="font-medium">{lines.headline}</p>
      <p className="text-sm text-muted">{lines.limits}</p>
      <Link to="/plan" className="min-h-11 pt-2 text-sm font-medium underline underline-offset-4">
        {t('plan.link')}
      </Link>
    </section>
  )
}
