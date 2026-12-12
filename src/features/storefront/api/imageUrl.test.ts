import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it } from 'vitest'
import { imageUrl } from './storefrontApi'

const client = {
  storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: `https://x/${p}` } }) }) },
} as unknown as SupabaseClient

describe('imageUrl', () => {
  it('asks for the full file by default (logos and banners have no thumbnail)', () => {
    expect(imageUrl(client, 'o/logo/a.webp')).toBe('https://x/o/logo/a.webp')
  })
  it('asks for the _t thumbnail only when told to (product pictures)', () => {
    expect(imageUrl(client, 'o/p/a.webp', true)).toBe('https://x/o/p/a_t.webp')
  })
})
