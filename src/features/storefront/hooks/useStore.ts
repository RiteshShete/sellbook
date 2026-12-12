import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { z } from 'zod'
import { queryKeys } from '../../../lib/queryKeys'
import { useAuth } from '../../auth/useAuth'
import { cancelMyOrder, claimPayment, fetchAddresses, fetchDeliveryQuote, fetchMyOrders, fetchOrder, fetchStoreCatalog, fetchStoreShop, rateOrder, startOnlinePayment, switchToCod } from '../api/storefrontApi'
import type { RateOrderRequest } from '../contract'
import { isWaitingForOnlinePayment } from '../track/paymentView'
import { isOrderFinal } from '../track/timeline'

const FIVE_MINUTES = 5 * 60_000

/** The public shop. Visitors are not signed in, so everything here works with the anon key only. */
export function useStoreShop(slug: string) {
  const { client } = useAuth()
  return useQuery({ queryKey: queryKeys.store.shop(slug), queryFn: () => fetchStoreShop(client, slug), staleTime: FIVE_MINUTES })
}

export function useStoreCatalog(slug: string) {
  const { client } = useAuth()
  return useQuery({ queryKey: queryKeys.store.catalog(slug), queryFn: () => fetchStoreCatalog(client, slug), staleTime: FIVE_MINUTES })
}

/** The delivery charge for a pincode (signed-in customers); waits until the pincode is complete. */
export function useDeliveryQuote(slug: string, pincode: string | null) {
  const { client, status } = useAuth()
  return useQuery({
    queryKey: queryKeys.store.quote(slug, pincode ?? ''),
    queryFn: () => fetchDeliveryQuote(client, slug, pincode ?? ''),
    enabled: status === 'signedIn' && pincode !== null,
    staleTime: FIVE_MINUTES,
  })
}

export function useMyOrders(slug: string) {
  const { client, status } = useAuth()
  return useQuery({ queryKey: queryKeys.store.orders(slug), queryFn: () => fetchMyOrders(client, slug), enabled: status === 'signedIn' })
}

/** An order, checked again every 20 seconds (and when the tab is opened) until nothing more can change. */
export function useStoreOrder(id: string) {
  const { client, status } = useAuth()
  return useQuery({
    queryKey: queryKeys.store.order(id),
    queryFn: () => fetchOrder(client, id),
    enabled: status === 'signedIn',
    // an online payment in progress is checked every 5 seconds, so the page flips to "Paid" by itself
    refetchInterval: (q) => (q.state.data && isOrderFinal(q.state.data) ? false : isWaitingForOnlinePayment(q.state.data) ? 5_000 : 20_000),
  })
}

export function useAddresses() {
  const { client, status } = useAuth()
  return useQuery({ queryKey: queryKeys.store.addresses, queryFn: () => fetchAddresses(client), enabled: status === 'signedIn' })
}

export function useCancelOrder(slug: string) {
  const { client } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => cancelMyOrder(client, id),
    onSuccess: (_r, id) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.store.order(id) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.store.orders(slug) }),
      ]),
  })
}

/** Rate a delivered order; the list is read again so the button shows the stars. */
export function useRateOrder(slug: string) {
  const { client } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (request: z.infer<typeof RateOrderRequest>) => rateOrder(client, request),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.store.orders(slug) }),
  })
}

/** "I have paid" and "pay on delivery instead": both change the order, so its page and the list are read again. */
export function usePaymentActions(slug: string, orderId: string) {
  const { client } = useAuth()
  const queryClient = useQueryClient()
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.store.order(orderId) }),
      queryClient.invalidateQueries({ queryKey: queryKeys.store.orders(slug) }),
    ])
  return {
    claim: useMutation({ mutationFn: (utr: string) => claimPayment(client, orderId, utr), onSuccess: refresh }),
    cod: useMutation({ mutationFn: () => switchToCod(client, orderId), onSuccess: refresh }),
    pay: useMutation({ mutationFn: (returnUrl: string) => startOnlinePayment(client, orderId, returnUrl) }),
  }
}

