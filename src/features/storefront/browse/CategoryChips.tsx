import { t } from '../i18n'
import type { StoreCatalog } from '../types'

/** The category pills (Figma 869:161): the chosen one is filled, the rest outlined; "pressed" is announced. */
export function CategoryChips({
  catalog,
  category,
  onCategory,
}: {
  catalog: StoreCatalog
  category: string
  onCategory: (c: string) => void
}) {
  const known = new Set(catalog.categories.map((c) => c.id))
  const hasOther = catalog.products.some((p) => p.category_id === null || !known.has(p.category_id))
  const chips = [
    { id: 'all', label: t('catalog.all') },
    ...catalog.categories.map((c) => ({ id: c.id, label: c.name })),
    ...(hasOther && catalog.categories.length > 0
      ? [{ id: 'none', label: t('catalog.other') }]
      : []),
  ]
  if (chips.length <= 1) return null
  return (
    <div
      className="flex gap-2.5 overflow-x-auto px-4"
      role="group"
      aria-label={t('catalog.categories')}
    >
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-pressed={category === c.id}
          onClick={() => onCategory(c.id)}
          className="flex min-h-11 shrink-0 items-center"
        >
          <span
            className={`rounded-full border border-teal px-3 py-1.5 text-sm font-medium leading-[22px] ${category === c.id ? 'bg-teal text-on-accent' : 'text-teal'}`}
          >
            {c.label}
          </span>
        </button>
      ))}
    </div>
  )
}
