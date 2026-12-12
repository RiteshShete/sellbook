import { t } from '../i18n'
import { Ico } from '../components/Ico'

/** The search box (Figma 869:161): a rounded field with the magnifier, as tall as a thumb needs. */
export function CatalogSearch({ query, onQuery }: { query: string; onQuery: (q: string) => void }) {
  return (
    <label className="relative mx-4 block">
      <span className="sr-only">{t('catalog.search')}</span>
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted">
        <Ico name="search" size={18} />
      </span>
      <input
        type="search"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        placeholder={t('catalog.search')}
        className="min-h-11 w-full rounded-xl border border-border-strong bg-surface pl-11 pr-4 text-sm outline-none placeholder:text-muted focus:border-text focus:ring-1 focus:ring-text"
      />
    </label>
  )
}
