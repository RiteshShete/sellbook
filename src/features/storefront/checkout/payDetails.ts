import type { SupabaseClient } from '@supabase/supabase-js'
import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { queryKeys } from '../../../lib/queryKeys'
import { useAuth } from '../../auth/useAuth'

// Not in the frozen contract.ts on purpose: this is a new signed-in-only function (migration 20261214100000), and its
// schema lives here, in the lazy checkout chunk, so the catalogue page does not download it.
const PayDetails = z
  .object({ upi_id: z.string().min(1).nullable(), payee_name: z.string().min(1).nullable() })
  .strict()
export type PayDetails = z.infer<typeof PayDetails>

/** The shop's UPI ID and payee name for the payment step (both null when the shop would not take UPI for this order). */
async function fetchPayDetails(client: SupabaseClient, slug: string): Promise<PayDetails> {
  const { data, error } = await client.rpc('pay_details', { p_slug: slug })
  if (error) throw new Error(error.message)
  return PayDetails.parse(data)
}

/**
 * A failure here is not an error screen: the card is a convenience, and without it the customer still pays on the order
 * page after Place Order, as before. So the payment step just does not show it.
 */
export function usePayDetails(slug: string) {
  const { client, status } = useAuth()
  return useQuery({
    queryKey: queryKeys.store.payDetails(slug),
    queryFn: () => fetchPayDetails(client, slug),
    enabled: status === 'signedIn',
    staleTime: 5 * 60 * 1000,
    retry: false,
  })
}
