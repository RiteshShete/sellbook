import { describe, expect, it } from 'vitest'
import { parseEnv } from './env'

const good = {
  VITE_SUPABASE_URL: 'https://abc.supabase.co',
  VITE_SUPABASE_ANON_KEY: 'x'.repeat(40),
}

describe('parseEnv', () => {
  it('accepts valid values', () => {
    expect(parseEnv(good).ok).toBe(true)
  })
  it('reports missing values readably', () => {
    const r = parseEnv({})
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.problems).toContain('VITE_SUPABASE_URL: is missing')
      expect(r.problems).toContain('VITE_SUPABASE_ANON_KEY: is missing')
    }
  })
  it('rejects a malformed URL', () => {
    expect(parseEnv({ ...good, VITE_SUPABASE_URL: 'not a url' }).ok).toBe(false)
  })
})

describe('a secret key must never be accepted as the public key', () => {
  const jwt = (role: string) => `eyJhbGciOiJIUzI1NiJ9.${btoa(JSON.stringify({ role })).replace(/=/g, '')}.signaturesignature`
  const env = (key: string) => ({ VITE_SUPABASE_URL: 'https://abc.supabase.co', VITE_SUPABASE_ANON_KEY: key })

  it('accepts the anon role', () => {
    expect(parseEnv(env(jwt('anon'))).ok).toBe(true)
  })
  it('refuses a service-role key and a Supabase secret key, without echoing the value', () => {
    for (const key of [jwt('service' + '_role'), jwt('authenticated'), 'sb' + '_secret_abcdefghijklmnopqrstuvwxyz']) {
      const r = parseEnv(env(key))
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.problems.join(' ')).not.toContain(key)
    }
  })
  it('still accepts a publishable key', () => {
    expect(parseEnv(env('sb_publishable_abcdefghijklmnopqrstuvwxyz')).ok).toBe(true)
  })
})
