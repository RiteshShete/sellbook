import { Link } from 'react-router-dom'
import { Page } from '../../app/Page'
import { Select } from '../../components/ui'
import { HELP } from './helpText'
import { LANGS, useOnbLang, type Lang } from './i18n'

/** Help: short answers to what a new owner asks first, in the language they chose. */
export function HelpPage() {
  const { lang, setLang, t } = useOnbLang()
  return (
    <Page title={t('help.title')} back="/">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-3 px-4 py-4">
        <Select
          label={t('lang.label')}
          value={lang}
          options={LANGS.map((l) => ({ value: l.value, label: l.label }))}
          onChange={(e) => setLang(e.target.value as Lang)}
        />
        <Link to="/more/start" className="min-h-11 font-medium underline underline-offset-4">
          {t('help.start')}
        </Link>
        <div className="flex flex-col gap-2">
          {HELP[lang].map((h) => (
            <details key={h.q} className="rounded-2xl border border-border bg-surface px-4">
              <summary className="min-h-11 cursor-pointer py-3 font-medium">{h.q}</summary>
              <p className="pb-4 text-muted">{h.a}</p>
            </details>
          ))}
        </div>
      </div>
    </Page>
  )
}
