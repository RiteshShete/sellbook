import type { SupabaseClient } from '@supabase/supabase-js'
import { describe, expect, it, vi } from 'vitest'
import type { Settings } from '../schemas'
import { uploadAsset } from './settingsApi'

// Only the upload is reached in these cases, so the client is a stub with that one call.
const clientRefusing = () => {
  const upload = vi
    .fn()
    .mockResolvedValue({ error: { message: 'new row violates row-level security policy' } })
  return { upload, client: { storage: { from: () => ({ upload }) } } as unknown as SupabaseClient }
}
const png = () => new File(['x'], 'logo.png', { type: 'image/png' })
const settings = (logo_path: string | null) =>
  ({ id: 's1', owner_id: 'o1', logo_path, qr_path: null }) as unknown as Settings

describe('uploadAsset when the storage refuses the file', () => {
  it('tells the owner to remove the current picture first when one exists', async () => {
    const { client } = clientRefusing()
    await expect(
      uploadAsset(client, settings('o1/2026/logo-old.png'), 'logo', png()),
    ).rejects.toThrow(/remove the current picture first/)
  })
  it('keeps the plain database message when there is no picture to replace', async () => {
    const { client } = clientRefusing()
    await expect(uploadAsset(client, settings(null), 'logo', png())).rejects.toThrow(
      /plan has ended or your bill storage is full/,
    )
  })
})
