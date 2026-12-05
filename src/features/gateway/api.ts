import type { SupabaseClient } from '@supabase/supabase-js'
import { throwIfError } from '../../lib/dbError'
import { GatewaySchema, TestResultSchema, type Gateway } from './schemas'

export async function fetchGateway(client: SupabaseClient): Promise<Gateway> {
  const { data, error } = await client.rpc('my_gateway')
  throwIfError(error)
  return GatewaySchema.parse(data)
}

/** The secret goes to the database once (into Vault) and is never read back. */
export async function connectGateway(
  client: SupabaseClient,
  a: { provider: string; mode: 'test' | 'live'; merchantRef: string; secret: string },
): Promise<Gateway> {
  const { data, error } = await client.rpc('connect_gateway', {
    p_provider: a.provider,
    p_mode: a.mode,
    p_merchant_ref: a.merchantRef,
    p_secret: a.secret,
  })
  throwIfError(error)
  return GatewaySchema.parse(data)
}

export async function setGatewayEnabled(client: SupabaseClient, enabled: boolean): Promise<Gateway> {
  const { data, error } = await client.rpc('set_gateway_enabled', { p_enabled: enabled })
  throwIfError(error)
  return GatewaySchema.parse(data)
}

export async function disconnectGateway(client: SupabaseClient): Promise<void> {
  const { error } = await client.rpc('disconnect_gateway')
  throwIfError(error)
}

/** Asks the provider (from the server, with the saved keys) to accept the connection. */
export async function testGateway(client: SupabaseClient): Promise<{ ok: boolean; message?: string }> {
  const { data, error } = await client.functions.invoke('pay-test', { method: 'POST' })
  if (error) throw new Error('Could not reach the payment test. Check your internet and try again.')
  return TestResultSchema.parse(data)
}
