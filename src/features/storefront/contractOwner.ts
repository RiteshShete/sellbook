/**
 * Owner-only request and response shapes of the storefront contract (the customer-facing ones stay in contract.ts).
 * Kept in their own file so the customer shop does not download them. Same rules as contract.ts: frozen, change only with the owner.
 */
import { z } from 'zod'
import { ThemeSchema } from '../../lib/shopTheme'
import { AdvancePercent, DateOnly, DELIVERY_MODES, Paise, Phone, SlugSchema, Timestamp, Uuid } from './contract'

// ---- Owner ------------------------------------------------------------------------------------------------

export const CreateShopRequest = z.strictObject({
  p_invite: z.string().min(6).max(20),
  p_slug: SlugSchema,
  p_name: z.string().min(1).max(100),
})

/** Allow-listed keys only; money in paise (API layer sends rupees). */
export const UpdateShopRequest = z.strictObject({
  tagline: z.string().max(120).nullish(),
  banner_text: z.string().max(200).nullish(),
  city: z.string().max(80).nullish(),
  fssai_no: z.string().max(20).nullish(),
  delivery_note: z.string().max(200).nullish(),
  closed_message: z.string().max(200).nullish(),
  whatsapp: Phone.nullish(),
  logo_path: z.string().nullish(),
  accepts_orders: z.boolean().optional(),
  delivery_mode: z.enum(DELIVERY_MODES).optional(),
  delivery_fee: Paise.optional(),
  min_order: Paise.optional(),
  free_delivery_above: Paise.nullish(),
  lead_time_hours: z.number().int().min(0).max(720).optional(),
  pay_upi: z.boolean().optional(),
  pay_cod: z.boolean().optional(),
  cod_advance_percent: AdvancePercent,
  /** null puts the standard look back. */
  theme: ThemeSchema.nullish(),
  /** Owner app only: what the shop sells (decides if food-only product details are offered). */
  sells: z.enum(['food', 'other', 'both']).optional(),
})

export const PublishChecklistItems = [
  'shop_name',
  'slug',
  'available_variant',
  'whatsapp',
  'recovery_email',
  'payment_method',
  'fulfilment',
  'plan_active',
] as const
export const SetShopPublishedResponse = z.strictObject({
  published: z.boolean(),
  missing: z.array(z.enum(PublishChecklistItems)),
})

export const BulkOfferRequest = z.strictObject({
  variant_ids: z.array(Uuid).min(1),
  percent_off: z.number().min(1).max(90).optional(),
  amount_off: Paise.optional(),
  label: z.string().max(40).nullish(),
  /** Inclusive IST dates; the server stores the exclusive next-day IST midnight. */
  starts_on: DateOnly,
  ends_on: DateOnly,
})
export const EndOffersRequest = z.strictObject({ p_variant_ids: z.array(Uuid).nullable() })

const Version = z.number().int().min(1)
export const ConfirmOrderRequest = z.strictObject({
  p_id: Uuid,
  p_note: z.string().max(300).nullish(),
  v: Version,
})
export const DECLINE_REASONS = ['out_of_stock', 'too_far', 'closed', 'other'] as const
export const DeclineOrderRequest = z.strictObject({
  p_id: Uuid,
  p_reason: z.string().min(1).max(300),
  v: Version,
})
export const DeclineOrderResponse = z.strictObject({ refund_needed: z.boolean() })
export const VerifyPaymentRequest = z.strictObject({ p_id: Uuid, v: Version })
export const VerifyPaymentResponse = z.strictObject({
  duplicate_utr_order_no: z.number().int().nullable(),
})
export const RejectPaymentRequest = z.strictObject({
  p_id: Uuid,
  p_reason: z.string().min(1).max(300),
  v: Version,
})
export const SetCustomerBlockRequest = z.strictObject({
  p_customer: Uuid,
  p_blocked: z.boolean(),
})
export const ShopCustomerSchema = z.strictObject({
  customer_user_id: Uuid,
  customer_name: z.string(),
  customer_phone: Phone,
  first_order_at: Timestamp,
  last_order_at: Timestamp,
  order_count: z.number().int(),
  is_blocked: z.boolean(),
  owner_note: z.string().nullable(),
})
export const MyCustomersResponse = z.array(ShopCustomerSchema)
