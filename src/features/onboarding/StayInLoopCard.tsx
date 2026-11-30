import { useState } from 'react'
import { Button } from '../../components/ui'
import { canPromptInstall, isInstalled, isIphone, promptInstall } from '../../lib/installPrompt'
import { PushCard } from '../push/PushCard'
import { useOnbLang } from './i18n'

/** Shown after the shop is published: phone alerts for orders, and adding the app to the home screen. */
export function StayInLoopCard() {
  const { t } = useOnbLang()
  const [, refresh] = useState(0)
  const installed = isInstalled()

  return (
    <section aria-label={t('stay.title')} className="flex flex-col gap-3">
      <h2 className="font-display text-xl">{t('stay.title')}</h2>
      <PushCard />
      {!installed && (canPromptInstall() || isIphone()) && (
        <div className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4">
          <p>{t('stay.install')}</p>
          {canPromptInstall() ? (
            <Button
              onClick={() => {
                void promptInstall().then(() => refresh((n) => n + 1))
              }}
            >
              {t('stay.installButton')}
            </Button>
          ) : (
            <p className="text-sm text-muted">{t('stay.installIphone')}</p>
          )}
        </div>
      )}
    </section>
  )
}
