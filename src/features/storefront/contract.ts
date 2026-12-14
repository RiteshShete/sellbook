/**
 * Storefront contract (milestone S0, FROZEN until the owner approves a change).
 * One zod schema per request/response of every function in STOREFRONT_PLAN section 7.
 * Rules: money in = integer paise (the API layer converts with fromPaise); money out = dbMoney
 * (numeric -> paise); responses to anon and customers are STRICT, so a leaked field
 * (upi_id, owner_id, cost_price ...) fails parsing instead of being ignored.
 * Nothing here calls the network: S1 writes the SQL, S2+ write the API layer against these.
 */
import { z } from 'zod'
import { SizeUnitSchema, dbAmount } from '../../lib/measure'
import { ThemeSchema } from '../../lib/shopTheme'
import { dbMoney } from '../../lib/zodMoney'

// ---- Shared pieces ----------------------------------------------------------------------------------

export const ERROR_CODES = {
  SB409: 'stale version',
  SB420: 'shop closed, missing or at its plan limit',
  SB421: 'below minimum order',
  SB422: 'item unavailable or not from this shop',
  SB423: 'requested date before the lead time',
  SB424: 'too many open orders',
  SB425: 'invalid state change',
  SB426: 'customer blocked',
  SB427: 'invalid input',
  SB428: 'invite missing, used or expired',
  SB429: 'daily order cap reached',
  SB433: 'the shop does not deliver to this pincode',
} as const
export type ErrorCode = keyof typeof ERROR_CODES

/** What the checkout shows for an address: the charge for its pincode (delivery_quote). */
export const DeliveryQuoteSchema = z.strictObject({
  deliverable: z.boolean(),
  fee: dbMoney,
  free_above: dbMoney.nullable(),
  area: z.string().nullable(),
})

export const LIMITS = {
  maxLines: 30,
  maxQty: 50,
  maxTotalPaise: 5_000_000, // Rs 50,000
  openOrdersPerShop: 5,
  ordersPer24h: 20,
  maxAddresses: 5,
  maxImages: 5,
  maxAdvanceDays: 30,
  maxClaims: 3,
} as const

export const Uuid = z.guid()
export const DateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
export const Timestamp = z.string().min(10)
export const SlugSchema = z.string().regex(/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/)
/** Digits with country code, e.g. 919876543210 (lib/phone.ts normalizePhone). */
export const Phone = z.string().regex(/^\d{10,15}$/)
export const Paise = z.number().int().nonnegative()
export const AdvancePercent = z.number().int().min(0).max(90).optional()
const Pincode = z.string().regex(/^[1-9][0-9]{5}$/)
const Utr = z.string().regex(/^\d{12}$/)

export const FULFILMENTS = ['delivery', 'pickup'] as const
export const DELIVERY_MODES = ['delivery', 'pickup', 'both'] as const
export const PAYMENT_METHODS = ['upi', 'cod', 'online'] as const
export const CONFIRMATION = ['not_needed', 'pending', 'confirmed', 'declined'] as const
export const CLAIM_STATUS = ['none', 'claimed', 'verified', 'rejected'] as const
export const VEG_TYPES = ['veg', 'non_veg', 'egg'] as const
export const NUTRITION_KEYS = [
  'energy_kcal',
  'protein_g',
  'carbs_g',
  'sugars_g',
  'fat_g',
  'fibre_g',
  'sodium_mg',
] as const

export const AddressSchema = z.strictObject({
  name: z.string().min(1).max(100),
  phone: Phone,
  line1: z.string().min(1).max(200),
  line2: z.string().max(200).nullish(),
  area: z.string().max(100).nullish(),
  city: z.string().min(1).max(100),
  pincode: Pincode,
  landmark: z.string().max(100).nullish(),
})

// ---- Public (anon) ------------------------------------------------------------------------------------

export const StorefrontShopSchema = z.strictObject({
  slug: SlugSchema,
  name: z.string(),
  tagline: z.string().nullable(),
  banner_text: z.string().nullable(),
  logo_path: z.string().nullable(),
  whatsapp: Phone.nullable(),
  city: z.string().nullable(),
  fssai_no: z.string().nullable(),
  accepts_orders: z.boolean(),
  closed_message: z.string().nullable(),
  delivery_mode: z.enum(DELIVERY_MODES),
  delivery_fee: dbMoney,
  free_delivery_above: dbMoney.nullable(),
  min_order: dbMoney,
  lead_time_hours: z.number().int(),
  delivery_note: z.string().nullable(),
  /** True only when a valid UPI ID exists; the ID itself is never public. */
  pay_upi: z.boolean(),
  pay_cod: z.boolean(),
  /** Percent of the order paid by UPI up front when the customer picks Pay on delivery (0 = off). Optional: a database without the cod-advance migration sends none. */
  cod_advance_percent: AdvancePercent,
  /** Present (true) only for a shop whose own payment gateway is on; absent for every other shop. */
  pay_online: z.boolean().optional(),
  pickup_address: z.string().nullable(),
  /** IST date computed on the server so a wrong phone clock cannot change it. */
  earliest_date: DateOnly,
  /** The shop's own colours and fonts; the key is absent for a shop that has not chosen a look. */
  theme: ThemeSchema.optional(),
})
/** null = unpublished, deleted or unknown slug (all look the same). */
export const StorefrontShopResponse = StorefrontShopSchema.nullable()

export const StorefrontVariantSchema = z.strictObject({
  id: Uuid,
  name: z.string(),
  size_amount: dbAmount.nullable(),
  size_unit: SizeUnitSchema.nullable(),
  /** Normal price (MRP). */
  price: dbMoney,
  offer_price: dbMoney.nullable(),
  offer_label: z.string().nullable(),
  offer_ends_at: Timestamp.nullable(),
  /** effective_price(variant, now()): the only price the cart may show. */
  effective_price: dbMoney,
  /** Pieces left when the shop counts stock; null / absent = not counted (no limit). */
  stock_left: z.number().int().nullish(),
})

export const StorefrontProductSchema = z.strictObject({
  id: Uuid,
  category_id: Uuid.nullable(),
  name: z.string(),
  description: z.string().nullable(),
  ingredients: z.string().nullable(),
  nutrition: z.partialRecord(z.enum(NUTRITION_KEYS), z.number()).nullable(),
  allergens: z.array(z.string()),
  veg_type: z.enum(VEG_TYPES).nullable(),
  shelf_life: z.string().nullable(),
  /** Label + value rows the owner added (Fabric: Cotton); absent before the details migration. */
  details: z.array(z.strictObject({ label: z.string(), value: z.string() })).nullish(),
  /** Made to order: ready in N days; null / absent = ready stock. */
  lead_time_days: z.number().int().nullish(),
  is_available: z.boolean(),
  image_paths: z.array(z.string()).max(LIMITS.maxImages),
  variants: z.array(StorefrontVariantSchema),
})

export const StorefrontCatalogSchema = z.strictObject({
  categories: z.array(z.strictObject({ id: Uuid, name: z.string(), sort_order: z.number().int() })),
  products: z.array(StorefrontProductSchema),
})

export const SlugAvailableResponse = z.boolean()

// ---- Customer ------------------------------------------------------------------------------------------

export const MyContextSchema = z.strictObject({
  is_owner: z.boolean(),
  shop_slug: SlugSchema.nullable(),
  has_customer_profile: z.boolean(),
})

export const RegisterCustomerRequest = z.strictObject({
  p_name: z.string().min(1).max(100),
  p_phone: Phone,
})

export const AddressRowSchema = AddressSchema.extend({
  id: Uuid,
  label: z.string().nullable(),
  is_default: z.boolean(),
})
export const UpsertAddressRequest = AddressSchema.extend({
  id: Uuid.optional(),
  label: z.string().max(40).nullish(),
  is_default: z.boolean().optional(),
})

/** Everything the browser may send. Prices, totals and owner ids are deliberately absent. */
export const PlaceOrderRequest = z
  .strictObject({
    slug: SlugSchema,
    items: z
      .array(z.strictObject({ variant_id: Uuid, qty: z.number().int().min(1).max(LIMITS.maxQty) }))
      .min(1)
      .max(LIMITS.maxLines),
    fulfilment: z.enum(FULFILMENTS),
    address: AddressSchema.optional(),
    address_id: Uuid.optional(),
    requested_for: DateOnly,
    notes: z.string().max(300).nullish(),
    payment_method: z.enum(PAYMENT_METHODS),
    idempotency_key: Uuid,
  })
  .refine((v) => v.fulfilment === 'pickup' || v.address || v.address_id, {
    message: 'delivery needs an address',
  })

export const OrderBreakdownSchema = z.strictObject({
  subtotal: dbMoney,
  offer_savings: dbMoney,
  delivery_fee: dbMoney,
  total: dbMoney,
})

/** UPI details are present ONLY while the order is an unpaid UPI order. */
export const PaymentInfoSchema = z.strictObject({
  method: z.enum(PAYMENT_METHODS),
  upi_id: z.string().nullable(),
  payee_name: z.string().nullable(),
  /** Pay-on-delivery advance: amount due up front, and whether the owner has verified it. Optional for the same reason as above. */
  advance_due: dbMoney.optional(),
  advance_paid: z.boolean().optional(),
})

export const PlaceOrderResponse = z.strictObject({
  order_id: Uuid,
  order_no: z.number().int(),
  breakdown: OrderBreakdownSchema,
  payment: PaymentInfoSchema,
})

export const CustomerOrderLine = z.strictObject({
  product_name: z.string(),
  variant_name: z.string(),
  qty: z.number().int(),
  unit_price: dbMoney,
  list_price: dbMoney.nullable(),
  offer_label: z.string().nullable(),
})

export const CustomerOrderSummary = z.strictObject({
  id: Uuid,
  order_no: z.number().int(),
  created_at: Timestamp,
  status: z.enum(['new', 'ready', 'delivered', 'cancelled']),
  confirmation_status: z.enum(CONFIRMATION),
  payment_status: z.enum(['pending', 'paid']),
  payment_claim_status: z.enum(CLAIM_STATUS),
  total: dbMoney,
})
export const CustomerOrdersListRequest = z.strictObject({
  p_slug: SlugSchema,
  p_limit: z.number().int().min(1).max(50).default(20),
  p_before: Timestamp.nullish(),
})
/** One row of the orders list: the summary plus the first three lines (picture when the product has one), the unit count and the customer's own rating. Owner-approved contract change (Dec 2026). */
export const CustomerOrderListItem = CustomerOrderSummary.extend({
  item_count: z.number().int().min(0),
  items: z.array(z.strictObject({ name: z.string(), image: z.string().nullable() })).max(3),
  rating: z.number().int().min(1).max(5).nullable(),
  review: z.string().nullable(),
  can_write_review: z.boolean(),
})
export const CustomerOrdersListResponse = z.array(CustomerOrderListItem)

export const RateOrderRequest = z.strictObject({
  p_order_id: Uuid,
  p_rating: z.number().int().min(1).max(5),
  p_review: z.string().max(1000).nullable(),
})

export const CustomerOrderSchema = CustomerOrderSummary.extend({
  items: z.array(CustomerOrderLine),
  breakdown: OrderBreakdownSchema,
  fulfilment: z.enum(FULFILMENTS),
  address: AddressSchema.nullable(),
  requested_for: DateOnly.nullable(),
  notes: z.string().nullable(),
  decline_reason: z.string().nullable(),
  payment_reject_reason: z.string().nullable(),
  claim_count: z.number().int(),
  payment: PaymentInfoSchema,
  shop: z.strictObject({ name: z.string(), slug: SlugSchema, whatsapp: Phone.nullable() }),
})

export const ClaimPaymentRequest = z.strictObject({
  p_order_id: Uuid,
  p_utr: Utr.nullish(),
})
