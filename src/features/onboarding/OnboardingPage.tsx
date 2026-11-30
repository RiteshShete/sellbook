import { Check } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Page } from '../../app/Page'
import { Select, Skeleton } from '../../components/ui'
import { useShop } from '../shop/hooks/useShop'
import { ShareCard } from '../shop/components/ShareCard'
import { LANGS, useOnbLang, type Lang } from './i18n'
import { PlanCard } from './PlanCard'
import { ProgressBar } from './ProgressBar'
import { StayInLoopCard } from './StayInLoopCard'
import { useOnboarding } from './useOnboarding'

/** Get set up: the owner's steps with progress, each opening the screen that fixes it. Reached after creating a shop. */
export function OnboardingPage() {
  const onboarding = useOnboarding()
  const shop = useShop()
  const { lang, setLang, t } = useOnbLang()

  return (
    <Page title={t('page.title')} back="/">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-4">
        <Select
          label={t('lang.label')}
          value={lang}
          options={LANGS.map((l) => ({ value: l.value, label: l.label }))}
          onChange={(e) => setLang(e.target.value as Lang)}
        />
        <p className="text-muted">{t('page.intro')}</p>
        {!onboarding ? (
          <div role="status" aria-label="Loading" className="flex flex-col gap-3">
            <Skeleton className="h-6 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : (
          <>
            <ProgressBar
              done={onboarding.done}
              total={onboarding.total}
              label={t('progress', { done: onboarding.done, total: onboarding.total })}
            />
            <ol className="flex flex-col gap-3">
              {onboarding.steps.map((s, i) => (
                <li
                  key={s.id}
                  className="flex items-start gap-3 rounded-2xl border border-border bg-surface p-4"
                >
                  <span
                    aria-hidden
                    className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-semibold ${s.done ? 'bg-primary text-primary-fg' : 'bg-surface-2 text-body'}`}
                  >
                    {s.done ? <Check className="h-4 w-4" /> : i + 1}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <h2 className="font-semibold">
                      {t(`step.${s.id}`)}
                      {s.done && <span className="sr-only"> · {t('step.done')}</span>}
                      {s.optional && (
                        <span className="ml-2 text-sm font-normal text-muted">
                          {t('step.optional')}
                        </span>
                      )}
                    </h2>
                    <p className="text-sm text-muted">{t(`step.${s.id}.hint` as const)}</p>
                    {!s.done && (
                      <Link
                        to={s.to}
                        className="min-h-11 pt-2 text-sm font-medium underline underline-offset-4"
                      >
                        {t('step.open')}
                      </Link>
                    )}
                  </div>
                </li>
              ))}
            </ol>
            {onboarding.complete && (
              <section className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
                <h2 className="font-display text-xl">{t('all.title')}</h2>
                <p className="text-muted">{t('all.body')}</p>
                <Link to="/" className="min-h-11 font-medium underline underline-offset-4">
                  {t('all.today')}
                </Link>
              </section>
            )}
            {onboarding.steps.find((s) => s.id === 'publish')?.done && shop.data && (
              <>
                <ShareCard shop={shop.data} />
                <StayInLoopCard />
              </>
            )}
            <PlanCard />
          </>
        )}
      </div>
    </Page>
  )
}
