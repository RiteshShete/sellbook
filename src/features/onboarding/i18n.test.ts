import { describe, expect, it } from 'vitest'
import { DICTIONARIES, fill } from './i18n'

const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',')

describe('onboarding text', () => {
  it('has the same keys and placeholders in English, Marathi and Hindi', () => {
    const keys = Object.keys(DICTIONARIES.en)
    for (const lang of ['mr', 'hi'] as const) {
      expect(Object.keys(DICTIONARIES[lang])).toEqual(keys)
      for (const k of keys) {
        const key = k as keyof typeof DICTIONARIES.en
        expect(DICTIONARIES[lang][key].trim(), `${lang} ${k} is empty`).not.toBe('')
        expect(placeholders(DICTIONARIES[lang][key]), `${lang} ${k} placeholders`).toBe(
          placeholders(DICTIONARIES.en[key]),
        )
      }
    }
  })

  it('fills placeholders', () => {
    expect(fill('{done} of {total} done', { done: 2, total: 5 })).toBe('2 of 5 done')
    expect(fill('plain')).toBe('plain')
  })
})
