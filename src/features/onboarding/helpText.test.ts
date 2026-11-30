import { describe, expect, it } from 'vitest'
import { HELP } from './helpText'

describe('help text', () => {
  it('has the same number of non-empty entries in every language', () => {
    for (const lang of ['mr', 'hi'] as const) {
      expect(HELP[lang]).toHaveLength(HELP.en.length)
      for (const e of HELP[lang]) {
        expect(e.q.trim()).not.toBe('')
        expect(e.a.trim()).not.toBe('')
      }
    }
  })
})
