import { useState } from 'react'
import { Button, Chip, SegmentedControl, Select } from '../../../components/ui'
import {
  checkTheme,
  COLOR_KEYS,
  COLOR_LABELS,
  FONT_IDS,
  FONTS,
  type ColorKey,
  type FontId,
  type Theme,
} from '../../../lib/shopTheme'
import { THEME_PRESETS } from '../../../lib/shopThemePresets'
import { useSettings } from '../../settings/hooks/useSettings'
import { useUpdateShop } from '../hooks/useShop'
import type { Shop } from '../schemas'
import { ColorField } from './ColorField'
import { ThemePreview } from './ThemePreview'

const FONT_OPTIONS = FONT_IDS.map((id) => ({ value: id, label: FONTS[id].label }))
const MODES = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const

// The first starter (Cream) is the standard look, so a shop with no saved look starts from it.
const STANDARD: Theme = (() => {
  const first = THEME_PRESETS[0]
  if (!first) throw new Error('the starter looks are missing')
  return first.theme
})()

const same = (a: Theme, b: Theme) => JSON.stringify(a) === JSON.stringify(b)

/** Shop > Online shop: pick a look for the public shop pages (starter, 8 colours, light or dark, two fonts) and see it first. */
export function ThemeForm({ shop }: { shop: Shop }) {
  const settings = useSettings()
  const saved = shop.theme
  const [draft, setDraft] = useState<Theme>(saved ?? STANDARD)
  const save = useUpdateShop('Look saved')
  const reset = useUpdateShop('Back to the standard look')
  const problems = checkTheme(draft)
  const busy = save.isPending || reset.isPending
  const unchanged = saved !== null && same(draft, saved)

  const setColor = (key: ColorKey, hex: string) =>
    setDraft({ ...draft, colors: { ...draft.colors, [key]: hex } })
  const setFont = (which: 'primary' | 'secondary', id: string) =>
    setDraft({ ...draft, fonts: { ...draft.fonts, [which]: id as FontId } })

  return (
    <section
      aria-labelledby="shop-look"
      className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4"
    >
      <div className="flex flex-col gap-1">
        <h2 id="shop-look" className="font-display text-xl">
          Colours and fonts
        </h2>
        <p className="text-sm text-muted">
          {saved
            ? 'Your shop pages use your own look. Change it below and save.'
            : 'Your shop pages use the standard look. Pick a starter or set your own colours.'}
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-muted">Start from</p>
        <div className="flex flex-wrap gap-2">
          {THEME_PRESETS.map((p) => (
            <Chip key={p.id} selected={same(draft, p.theme)} onClick={() => setDraft(p.theme)}>
              {p.name}
            </Chip>
          ))}
        </div>
      </div>

      <ThemePreview theme={draft} shopName={settings.data?.shop_name ?? ''} slug={shop.slug} />

      <details className="group rounded-xl border border-border">
        <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium">
          Set your own colours and fonts
        </summary>
        <div className="flex flex-col gap-4 p-3 pt-1">
          <SegmentedControl
            label="Light or dark"
            options={[...MODES]}
            value={draft.mode}
            onChange={(mode) => setDraft({ ...draft, mode })}
          />

          <div className="flex flex-col gap-3">
            {COLOR_KEYS.map((key) => (
              <ColorField
                key={key}
                label={COLOR_LABELS[key]}
                value={draft.colors[key]}
                onChange={(hex) => setColor(key, hex)}
              />
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
            <Select
              label="Heading font"
              options={FONT_OPTIONS}
              value={draft.fonts.primary}
              onChange={(e) => setFont('primary', e.target.value)}
            />
            <Select
              label="Text font"
              options={FONT_OPTIONS}
              value={draft.fonts.secondary}
              onChange={(e) => setFont('secondary', e.target.value)}
            />
          </div>
        </div>
      </details>

      {problems.length > 0 && (
        <div role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger-ink">
          <p className="font-medium">Some colours are too faint to read. Change them to save:</p>
          <ul className="mt-1 list-disc pl-5">
            {problems.map((p) => (
              <li key={p.label}>
                {p.label} ({p.ratio.toFixed(1)} to 1, needs {p.need} to 1)
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Button
          block
          disabled={busy || problems.length > 0 || unchanged}
          onClick={() => save.mutate({ theme: draft })}
        >
          {save.isPending ? 'Saving…' : 'Save look'}
        </Button>
        {saved && (
          <Button
            variant="secondary"
            block
            disabled={busy}
            onClick={() => reset.mutate({ theme: null })}
          >
            Go back to the standard look
          </Button>
        )}
      </div>
    </section>
  )
}
