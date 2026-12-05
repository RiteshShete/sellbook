import { z } from 'zod'

export interface PhonePeInput {
  clientId: string
  clientSecret: string
  clientVersion: string
  webhookUser: string
  webhookPass: string
}

const ID = /^[A-Za-z0-9_.-]{3,64}$/

export type PhonePeDraft = { ok: true; merchantRef: string; secret: string } | { ok: false; errors: Partial<Record<keyof PhonePeInput, string>> }

/**
 * The PhonePe form into what the database stores: the Client ID is the (non-secret) merchant id; everything else is ONE secret
 * (JSON), which the Edge Function reads from Vault. The values are checked only for shape here; PhonePe checks the real keys
 * when the owner presses "Test connection".
 */
export function buildPhonePeSecret(i: PhonePeInput): PhonePeDraft {
  const errors: Partial<Record<keyof PhonePeInput, string>> = {}
  const clientId = i.clientId.trim()
  if (!ID.test(clientId)) errors.clientId = 'Paste the Client ID from PhonePe (letters, digits, - _ .)'
  if (i.clientSecret.trim().length < 8) errors.clientSecret = 'Paste the Client secret from PhonePe'
  if (!z.string().regex(/^\d{1,3}$/).safeParse(i.clientVersion.trim()).success) errors.clientVersion = 'The Client version is a number, usually 1'
  if (i.webhookUser.trim().length < 3) errors.webhookUser = 'Choose a username (3 or more characters)'
  if (i.webhookPass.trim().length < 8) errors.webhookPass = 'Choose a password (8 or more characters)'
  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return {
    ok: true,
    merchantRef: clientId,
    secret: JSON.stringify({
      client_secret: i.clientSecret.trim(),
      client_version: i.clientVersion.trim(),
      webhook_user: i.webhookUser.trim(),
      webhook_pass: i.webhookPass.trim(),
    }),
  }
}

/** The address the owner pastes into PhonePe's webhook settings. */
export function webhookUrl(supabaseUrl: string, provider: string): string {
  return `${supabaseUrl.replace(/\/+$/, '')}/functions/v1/pay-webhook/${provider}`
}
