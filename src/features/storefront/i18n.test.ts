import { describe, expect, it } from 'vitest'
import { tp } from './i18nPages'

describe('t', () => {
  it('returns the English text', () => {
    expect(tp('login.title')).toBe('Sign in')
  })

  it('fills placeholders and leaves unknown ones visible', () => {
    expect(tp('signup.intro', { shop: 'A Foods' })).toMatch(/^Order from A Foods and/)
    expect(tp('signup.intro')).toMatch(/\{shop\}/)
  })
})
