import { CaretDown } from '@phosphor-icons/react'
import { Link } from 'react-router-dom'
import { Page } from '../../app/Page'
import { Select } from '../../components/ui'
import { ContactCard } from './ContactCard'
import { HELP } from './helpText'
import { LANGS, useOnbLang, type Lang } from './i18n'

/** Help: short answers to what a new owner asks first, in the language they chose. */
export function HelpPage() {
  const { lang, setLang, t } = useOnbLang()
  return (
    <Page title={t('help.title')} back="/">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-3 px-4 py-4">
        <Select
          label={t('help.language')}
          value={lang}
          options={LANGS.map((l) => ({ value: l.value, label: l.label }))}
          onChange={(e) => setLang(e.target.value as Lang)}
        />
        <Link to="/more/start" className="min-h-11 font-medium text-success underline underline-offset-4">
          {t('help.start')}
        </Link>
        <div className="flex flex-col gap-2">
          {HELP[lang].map((h) => (
            <details key={h.q} className="group rounded-2xl border border-border bg-surface px-4">
              <summary className="flex min-h-11 cursor-pointer list-none items-start justify-between gap-2 py-3 font-medium [&::-webkit-details-marker]:hidden">
                {h.q}
                <CaretDown size={18} className="mt-1 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <p className="pb-4 text-muted">{h.a}</p>
            </details>
          ))}
        </div>
        <div className="mt-2">
          <ContactCard t={t} />
        </div>
      </div>
    </Page>
  )
}
