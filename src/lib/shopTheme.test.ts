import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  checkTheme,
  COLOR_KEYS,
  deriveTokens,
  FONT_IDS,
  FONTS,
  fontsHref,
  mix,
  ratio,
  themeStyle,
  ThemeSchema,
  type Theme,
} from './shopTheme'
import { THEME_PRESETS } from './shopThemePresets'

const [firstPreset] = THEME_PRESETS
if (!firstPreset) throw new Error('the starters are missing')
const first = firstPreset.theme

describe('colour maths', () => {
  it('mixes along the line between two colours', () => {
    expect(mix('#000000', '#ffffff', 0)).toBe('#000000')
    expect(mix('#000000', '#ffffff', 1)).toBe('#ffffff')
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080')
  })

  it('measures WCAG contrast (black on white is 21, same colour is 1)', () => {
    expect(ratio('#000000', '#ffffff')).toBeCloseTo(21, 5)
    expect(ratio('#777777', '#777777')).toBeCloseTo(1, 5)
    // The known value for #767676 on white (the lightest grey that passes 4.5).
    expect(ratio('#767676', '#ffffff')).toBeGreaterThan(4.5)
    expect(ratio('#777777', '#ffffff')).toBeLessThan(4.5)
  })
})

describe('the six starters', () => {
  it('are three light and three dark, each valid and readable', () => {
    expect(THEME_PRESETS).toHaveLength(6)
    expect(THEME_PRESETS.filter((p) => p.theme.mode === 'light')).toHaveLength(3)
    for (const p of THEME_PRESETS) {
      expect(ThemeSchema.safeParse(p.theme).success, p.name).toBe(true)
      expect(checkTheme(p.theme), `${p.name} has unreadable pairs`).toEqual([])
    }
  })
})

describe('checkTheme', () => {
  it('names the pair that is too faint', () => {
    const faint: Theme = { ...first, colors: { ...first.colors, text: '#f0e8d8' } }
    const problems = checkTheme(faint).map((p) => p.label)
    expect(problems).toContain('Text on the page background')
    expect(problems).toContain('Text on cards')
  })

  it('catches button text that cannot be read on the button', () => {
    const bad: Theme = { ...first, colors: { ...first.colors, primary: '#777777', on_primary: '#888888' } }
    expect(checkTheme(bad).map((p) => p.label)).toContain('Button text on buttons')
  })
})

describe('themeStyle', () => {
  it('is nothing for the standard look', () => {
    expect(themeStyle(null)).toBeUndefined()
    expect(themeStyle(undefined)).toBeUndefined()
  })

  it('sets the page tokens, their aliases, the fonts and the colour scheme', () => {
    const s = themeStyle(first) as Record<string, string>
    expect(s['--canvas']).toBe(first.colors.background)
    expect(s['--bg']).toBe(first.colors.background)
    expect(s['--surface']).toBe(first.colors.background)
    expect(s['--surface-2']).toBe(first.colors.card)
    expect(s['--text']).toBe(first.colors.text)
    expect(s['--primary']).toBe(first.colors.primary)
    expect(s['--primary-fg']).toBe(first.colors.on_primary)
    expect(s['--teal']).toBe(first.colors.accent)
    expect(s['--shop-primary']).toContain('Hanken Grotesk')
    expect(s.colorScheme).toBe('light')
  })

  it('derives readable text for the highlight colour', () => {
    const light = deriveTokens({ ...first, colors: { ...first.colors, accent: '#fbe38a' } })
    const dark = deriveTokens({ ...first, colors: { ...first.colors, accent: '#1a3a3a' } })
    expect(light['on-accent']).toBe('#111111')
    expect(dark['on-accent']).toBe('#ffffff')
  })
})

describe('fonts', () => {
  it('has ten, each with a stack that ends in a generic family', () => {
    expect(FONT_IDS).toHaveLength(10)
    for (const id of FONT_IDS) expect(FONTS[id].stack).toMatch(/(sans-serif|serif)$/)
  })

  it('asks Google only for the fonts that are not already in the app, in one request', () => {
    expect(fontsHref({ primary: 'hanken', secondary: 'inter' })).toBeNull()
    expect(fontsHref({ primary: 'poppins', secondary: 'inter' })).toBe(
      'https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600&display=swap',
    )
    expect(fontsHref({ primary: 'lora', secondary: 'lora' })).toBe(
      'https://fonts.googleapis.com/css2?family=Lora:wght@400;500;600&display=swap',
    )
    expect(fontsHref({ primary: 'playfair', secondary: 'dm-sans' })).toBe(
      'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;500;600&family=DM+Sans:wght@400;500;600&display=swap',
    )
  })
})

describe('ThemeSchema', () => {
  it('has the eight colours the database also requires', () => {
    expect(COLOR_KEYS).toHaveLength(8)
    expect(ThemeSchema.safeParse({ ...first, colors: { ...first.colors, text: 'red' } }).success).toBe(false)
    expect(ThemeSchema.safeParse({ ...first, mode: 'sepia' }).success).toBe(false)
    expect(ThemeSchema.safeParse({ ...first, extra: 1 }).success).toBe(false)
  })

  it('uses the same ten font ids and eight colour keys as the database check', () => {
    const sql = readFileSync('supabase/migrations/20261128100000_shop_theme.sql', 'utf8')
    const quoted = (text: string) => [...text.matchAll(/'([a-z0-9_-]+)'/g)].map((m) => m[1] as string)
    const fontList = /= any \(array\[([^\]]+)\]\)/.exec(sql)?.[1] ?? ''
    expect(quoted(fontList).sort()).toEqual([...FONT_IDS].sort())
    const colourList = /k in \('background'[^)]*\)/.exec(sql)?.[0] ?? ''
    expect(quoted(colourList).sort()).toEqual([...COLOR_KEYS].sort())
  })
})
