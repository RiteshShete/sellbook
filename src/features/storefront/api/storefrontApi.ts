import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { thumbPath } from '../../../lib/imageResize'
import {
  AddressRowSchema,
  ClaimPaymentRequest,
  CustomerOrderSchema,
  CustomerOrdersListResponse,
  DeliveryQuoteSchema,
  PlaceOrderRequest,
  PlaceOrderResponse,
  RateOrderRequest,
  StorefrontCatalogSchema,
  StorefrontShopResponse,
  UpsertAddressRequest,
} from '../contract'
import { customerErrorMessage } from '../errors'
import type { CustomerOrder, OrderSummary, StoreCatalog, StoreShop } from '../types'

/** A failed storefront call: `message` is already a sentence for the customer, `code` is the SB4xx code. */
export class StoreError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message)
  }
}

function fail(error: { code?: string; message: string }): never {
  throw new StoreError(customerErrorMessage(error), error.code ?? '')
}

/** null = no such shop, an unpublished one, or a reserved word: all look the same (nothing is revealed). */
export async function fetchStoreShop(client: SupabaseClient, slug: string): Promise<StoreShop | null> {
  const { data, error } = await client.rpc('storefront_shop', { p_slug: slug })
  if (error) fail(error)
  return StorefrontShopResponse.parse(data)
}

export async function fetchStoreCatalog(client: SupabaseClient, slug: string): Promise<StoreCatalog | null> {
  const { data, error } = await client.rpc('storefront_catalog', { p_slug: slug })
  if (error) fail(error)
  return StorefrontCatalogSchema.nullable().parse(data)
}

/** What delivering to this pincode costs at this shop (the same lookup place_order uses). */
export async function fetchDeliveryQuote(client: SupabaseClient, slug: string, pincode: string) {
  const { data, error } = await client.rpc('delivery_quote', { p_slug: slug, p_pincode: pincode })
  if (error) fail(error)
  return DeliveryQuoteSchema.parse(data)
}

/** The browser sends only variant ids and quantities (the schema rejects anything else); the server prices the order. */
export async function placeOrder(client: SupabaseClient, request: z.input<typeof PlaceOrderRequest>) {
  const body = PlaceOrderRequest.parse(request)
  const { data, error } = await client.rpc('place_order', { p: body })
  if (error) fail(error)
  return PlaceOrderResponse.parse(data)
}

export async function fetchMyOrders(client: SupabaseClient, slug: string): Promise<OrderSummary[]> {
  const { data, error } = await client.rpc('customer_orders_list', { p_slug: slug, p_limit: 30 })
  if (error) fail(error)
  return CustomerOrdersListResponse.parse(data)
}

export async function fetchOrder(client: SupabaseClient, id: string): Promise<CustomerOrder> {
  const { data, error } = await client.rpc('customer_order_get', { p_order_id: id })
  if (error) fail(error)
  return CustomerOrderSchema.parse(data)
}

export async function cancelMyOrder(client: SupabaseClient, id: string): Promise<void> {
  const { error } = await client.rpc('cancel_my_order', { p_order_id: id })
  if (error) fail(error)
}

/** Stars for a delivered order; the written review is accepted only while the shop's plan allows it. */
export async function rateOrder(client: SupabaseClient, request: z.infer<typeof RateOrderRequest>): Promise<void> {
  const { error } = await client.rpc('rate_order', RateOrderRequest.parse(request))
  if (error) fail(error)
}

/** "I have paid": tells the shop, with the bank reference when the customer has it. The shop confirms it, not the app. */
export async function claimPayment(client: SupabaseClient, id: string, utr: string): Promise<void> {
  const request = ClaimPaymentRequest.parse({ p_order_id: id, p_utr: utr === '' ? undefined : utr })
  const { error } = await client.rpc('claim_payment', request)
  if (error) fail(error)
}

export async function switchToCod(client: SupabaseClient, id: string): Promise<void> {
  const { error } = await client.rpc('switch_to_cod', { p_order_id: id })
  if (error) fail(error)
}

/** Asks the server to start a payment with the shop's gateway; returns the provider's checkout address. */
export async function startOnlinePayment(client: SupabaseClient, orderId: string, returnUrl: string): Promise<string> {
  const { data, error } = await client.functions.invoke('pay-create', { body: { order_id: orderId, return_url: returnUrl } })
  const url = z.object({ redirect_url: z.string().url() }).safeParse(data)
  if (error || !url.success) throw new StoreError(customerErrorMessage({ message: 'online payment failed', code: 'SB425' }), 'SB425')
  return url.data.redirect_url
}

export async function fetchAddresses(client: SupabaseClient) {
  const { data, error } = await client
    .from('customer_addresses')
    .select('id, label, name, phone, line1, line2, area, city, pincode, landmark, is_default')
    .is('deleted_at', null)
    .order('is_default', { ascending: false })
    .order('created_at')
  if (error) fail(error)
  return z.array(AddressRowSchema).parse(data)
}

export async function saveAddress(client: SupabaseClient, address: z.input<typeof UpsertAddressRequest>): Promise<void> {
  const { error } = await client.rpc('upsert_address', { p: UpsertAddressRequest.parse(address) })
  if (error) fail(error)
}

export async function deleteAddress(client: SupabaseClient, id: string): Promise<void> {
  const { error } = await client.rpc('delete_address', { p_id: id })
  if (error) fail(error)
}

/** Product pictures are public files and the grid asks for the small one. Logos and banners have no thumbnail: ask for the full file. */
export const imageUrl = (client: SupabaseClient, path: string, thumb = false): string =>
  client.storage.from('catalog').getPublicUrl(thumb ? thumbPath(path) : path).data.publicUrl
