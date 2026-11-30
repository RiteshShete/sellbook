import { Link } from 'react-router-dom'
import { useState } from 'react'
import { useOnbLang } from './i18n'
import { ProgressBar } from './ProgressBar'
import { useOnboarding } from './useOnboarding'

const hiddenKey = (slug: string) => `sellbook.onbHidden.${slug}`

function wasHidden(slug: string): boolean {
  try {
    return localStorage.getItem(hiddenKey(slug)) === '1'
  } catch {
    return false
  }
}

/**
 * On Today until the required set-up steps are done or the owner hides it (remembered on this phone).
 * It appears once its data has loaded, so it never shows for a finished shop.
 */
export default function GetStartedCard() {
  const onboarding = useOnboarding()
  const { t } = useOnbLang()
  const [hidden, setHidden] = useState<string | null>(null)
  if (
    !onboarding ||
    onboarding.complete ||
    hidden === onboarding.slug ||
    wasHidden(onboarding.slug)
  )
    return null
  const { next, done, total, slug } = onboarding

  function hide() {
    try {
      localStorage.setItem(hiddenKey(slug), '1')
    } catch {
      /* private window: hidden until the page is reloaded */
    }
    setHidden(slug)
  }

  return (
    <section
      aria-label={t('card.title')}
      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <h2 className="font-display text-xl">{t('card.title')}</h2>
        <button
          type="button"
          onClick={hide}
          className="min-h-11 shrink-0 px-2 text-sm text-muted underline underline-offset-4"
        >
          {t('card.hide')}
        </button>
      </div>
      <ProgressBar done={done} total={total} label={t('progress', { done, total })} />
      {next && (
        <p className="text-sm text-body">{t('card.next', { step: t(`step.${next.id}`) })}</p>
      )}
      <Link
        to="/more/start"
        className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-fg active:bg-primary-active"
      >
        {t('card.continue')}
      </Link>
    </section>
  )
}
