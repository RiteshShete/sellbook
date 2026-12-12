import { Ico } from './Ico'
import { t } from '../i18n'

/** The three steps over cart, checkout and payment (Figma 869:526): done = green tick, now = ringed, next = grey. */
export function StepDots({ current }: { current: 1 | 2 | 3 }) {
  return (
    <ol className="flex items-center gap-0.5 px-10" aria-label={t('steps.label')}>
      {([1, 2, 3] as const).map((n) => (
        <li key={n} className="contents" aria-current={n === current ? 'step' : undefined}>
          {n > 1 && <span aria-hidden className="h-0.5 min-w-px flex-1 rounded-sm bg-border" />}
          {n < current ? (
            <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full bg-success text-on-success">
              <Ico name="check" size={14} />
              <span className="sr-only">{t('steps.done', { n })}</span>
            </span>
          ) : (
            <span
              className={`grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full text-xs font-bold ${n === current ? 'border-[1.5px] border-text text-text' : 'border border-border-strong text-muted'}`}
            >
              {n}
            </span>
          )}
        </li>
      ))}
    </ol>
  )
}
