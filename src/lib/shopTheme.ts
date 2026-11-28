import type { CSSProperties } from 'react'
import { z } from 'zod'

/**
 * A shop's own look for its public pages: 8 colours, light or dark, and two fonts. Everything the page needs beyond
 * those 8 colours (soft surfaces, outlines, pressed buttons) is derived HERE, so the contrast check below judges
 * exactly the values the page will use. The database only checks the shape (supabase/migrations/20261128100000).
 */

/** The ten fonts. `hanken` and `inter` ship with the app; the rest come from Google Fonts (loaded only when chosen). */
export const FONT_IDS = [
  'hanken',
  'inter',
  'poppins',
  'dm-sans',
  'montserrat',
  'nunito',
  'playfair',
  'lora',
  'merriweather',
  'mukta',
] as const
export type FontId = (typeof FONT_IDS)[number]

interface FontInfo {
  label: string
  /** The CSS font-family stack. Devanagari falls back to a system font for fonts that have no Devanagari glyphs. */
  stack: string
  /** The `family=` part of the Google Fonts URL; null = already in the app. */
  google: string | null
}

const SYSTEM = "'Noto Sans Devanagari', 'Nirmala UI', 'Devanagari Sangam MN', Mukta"
const sans = (name: string) => `'${name}', ${SYSTEM}, system-ui, sans-serif`
const serif = (name: string) => `'${name}', ${SYSTEM}, Georgia, serif`

export const FONTS: Record<FontId, FontInfo> = {
  hanken: { label: 'Hanken Grotesk', stack: sans('Hanken Grotesk'), google: null },
  inter: { label: 'Inter', stack: sans('Inter'), google: null },
  poppins: { label: 'Poppins', stack: sans('Poppins'), google: 'Poppins:wght@400;500;600' },
  'dm-sans': { label: 'DM Sans', stack: sans('DM Sans'), google: 'DM+Sans:wght@400;500;600' },
  montserrat: { label: 'Montserrat', stack: sans('Montserrat'), google: 'Montserrat:wght@400;500;600' },
  nunito: { label: 'Nunito', stack: sans('Nunito'), google: 'Nunito:wght@400;500;600' },
  playfair: { label: 'Playfair Display', stack: serif('Playfair Display'), google: 'Playfair+Display:wght@400;500;600' },
  lora: { label: 'Lora', stack: serif('Lora'), google: 'Lora:wght@400;500;600' },
  merriweather: { label: 'Merriweather', stack: serif('Merriweather'), google: 'Merriweather:wght@400;500;600' },
  mukta: { label: 'Mukta (Marathi, Hindi)', stack: sans('Mukta'), google: 'Mukta:wght@400;500;600' },
}

/** One request for every Google font a theme uses; null when it uses only the two bundled fonts. */
export function fontsHref(fonts: { primary: FontId; secondary: FontId }): string | null {
  const families = [...new Set([fonts.primary, fonts.secondary])]
    .map((id) => FONTS[id].google)
    .filter((g): g is string => g !== null)
  return families.length === 0
    ? null
    : `https://fonts.googleapis.com/css2?${families.map((f) => `family=${f}`).join('&')}&display=swap`
}

const Hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Use a colour like #1a2b3c')

export const COLOR_KEYS = ['background', 'card', 'text', 'muted', 'border', 'primary', 'on_primary', 'accent'] as const
export type ColorKey = (typeof COLOR_KEYS)[number]

/** What the owner sees next to each colour. */
export const COLOR_LABELS: Record<ColorKey, string> = {
  background: 'Page background',
  card: 'Cards',
  text: 'Text',
  muted: 'Quiet text',
  border: 'Lines and borders',
  primary: 'Buttons',
  on_primary: 'Button text',
  accent: 'Highlights',
}

export const ThemeSchema = z.strictObject({
  mode: z.enum(['light', 'dark']),
  colors: z.strictObject({
    background: Hex,
    card: Hex,
    text: Hex,
    muted: Hex,
    border: Hex,
    primary: Hex,
    on_primary: Hex,
    accent: Hex,
  }),
  fonts: z.strictObject({ primary: z.enum(FONT_IDS), secondary: z.enum(FONT_IDS) }),
})
export type Theme = z.infer<typeof ThemeSchema>

// ---- colour maths (sRGB, WCAG 2) --------------------------------------------------------------------------------

type Rgb = [number, number, number]
const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb
const toHex = (c: Rgb) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`

/** `t` of the way from `a` to `b` (0 = a, 1 = b). */
export function mix(a: string, b: string, t: number): string {
  const x = toRgb(a)
  const y = toRgb(b)
  return toHex([0, 1, 2].map((i) => (x[i] ?? 0) + ((y[i] ?? 0) - (x[i] ?? 0)) * t) as Rgb)
}

function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }) as Rgb
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio, 1 to 21. */
export function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}

/** White or near-black, whichever reads better on `bg`. */
const readableOn = (bg: string) => (ratio('#ffffff', bg) >= ratio('#111111', bg) ? '#ffffff' : '#111111')

// ---- from the 8 colours to the page's tokens ----------------------------------------------------------------------

/** Every colour the page uses, named as the CSS variables in src/index.css (aliases included, see themeStyle). */
export function deriveTokens(t: Theme): Record<string, string> {
  const { background: bg, card, text, muted, border, primary, on_primary, accent } = t.colors
  const pole = t.mode === 'light' ? '#000000' : '#ffffff'
  return {
    canvas: bg,
    'surface-card': card,
    'surface-soft': mix(bg, text, 0.05),
    'surface-strong': mix(bg, text, 0.12),
    hairline: border,
    ink: text,
    body: mix(text, bg, 0.12),
    muted,
    'muted-soft': mix(muted, bg, 0.45),
    primary,
    'primary-active': mix(primary, pole, 0.14),
    'primary-disabled': mix(primary, bg, 0.6),
    'on-primary': on_primary,
    'border-strong': mix(bg, text, 0.55),
    'disabled-fg': mix(bg, text, 0.45),
    teal: accent,
    'on-accent': readableOn(accent),
  }
}

/** The names the Tailwind classes read: index.css points these at the raw tokens once, at :root, so they are set again here. */
const ALIASES: Record<string, string> = {
  bg: 'canvas',
  surface: 'canvas',
  'surface-2': 'surface-card',
  text: 'ink',
  border: 'hairline',
  'primary-fg': 'on-primary',
}

/** Inline style for the shop's page wrapper: the tokens, the two fonts and the colour scheme. Undefined = the standard look. */
export function themeStyle(theme: Theme | null | undefined): CSSProperties | undefined {
  if (!theme) return undefined
  const tokens = deriveTokens(theme)
  const style: Record<string, string> = { colorScheme: theme.mode }
  for (const [name, value] of Object.entries(tokens)) style[`--${name}`] = value
  for (const [alias, name] of Object.entries(ALIASES)) style[`--${alias}`] = tokens[name] ?? ''
  style['--shop-primary'] = FONTS[theme.fonts.primary].stack
  style['--shop-secondary'] = FONTS[theme.fonts.secondary].stack
  return style as CSSProperties
}

// ---- contrast check ----------------------------------------------------------------------------------------------------

export interface ContrastProblem {
  label: string
  ratio: number
  need: number
}

/** The pairs that must be readable (4.5 for text, 3 for buttons and outlines). Empty = fine to save. */
export function checkTheme(t: Theme): ContrastProblem[] {
  const c = t.colors
  const d = deriveTokens(t)
  const pairs: [string, string, string, number][] = [
    ['Text on the page background', c.text, c.background, 4.5],
    ['Text on cards', c.text, c.card, 4.5],
    ['Quiet text on the page background', c.muted, c.background, 4.5],
    ['Quiet text on cards', c.muted, c.card, 4.5],
    ['Button text on buttons', c.on_primary, c.primary, 4.5],
    ['Buttons against the page background', c.primary, c.background, 3],
    ['Highlights against the page background', c.accent, c.background, 3],
    ['Form outlines against the page background', d['border-strong'] ?? c.border, c.background, 3],
  ]
  return pairs
    .map(([label, fg, bg, need]) => ({ label, ratio: ratio(fg, bg), need }))
    .filter((p) => p.ratio < p.need)
}
