import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'
import { throwIfError } from '../../../lib/dbError'
import { queryKeys } from '../../../lib/queryKeys'
import { useAuth } from '../../auth/useAuth'

const ReviewSchema = z.object({ rating: z.number().int().min(1).max(5), review: z.string().nullable() })

/** The customer's rating of a delivered order (null until they rate it). The shop owner can read it; nobody can write it from here. */
export function useOrderReview(orderId: string, enabled: boolean) {
  const { client } = useAuth()
  return useQuery({
    queryKey: queryKeys.orderReview(orderId),
    enabled,
    queryFn: async () => {
      const { data, error } = await client.from('order_reviews').select('rating, review').eq('order_id', orderId).maybeSingle()
      throwIfError(error)
      return data === null ? null : ReviewSchema.parse(data)
    },
  })
}
