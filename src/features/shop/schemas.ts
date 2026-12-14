import { z } from 'zod'
import type { ShopRules } from '../../lib/pricing'
import { SizeUnitSchema, dbAmount } from '../../lib/measure'
import { dbMoney, dbMoneyNullable } from '../../lib/zodMoney'
import { ThemeSchema } from '../../lib/shopTheme'
import { DELIVERY_MODES, NUTRITION_KEYS } from '../storefront/contract'
import { PublishChecklistItems } from '../storefront/contractOwner'

export const SELLS = ['food', 'other', 'both'] as const

/** The owner's own `shops` row (row-level security shows only theirs). */
export const ShopSchema = z.object({
  slug: z.string(),
  tagline: z.string().nullable(),
  banner_text: z.string().nullable(),
  city: z.string().nullable(),
  fssai_no: z.string().nullable(),
  delivery_note: z.string().nullable(),
  closed_message: z.string().nullable(),
  whatsapp: z.string().nullable(),
  logo_path: z.string().nullable(),
  is_published: z.boolean(),
  ever_published: z.boolean(),
  accepts_orders: z.boolean(),
  delivery_mode: z.enum(DELIVERY_MODES),
  delivery_fee: dbMoney,
  min_order: dbMoney,
  free_delivery_above: dbMoneyNullable,
  lead_time_hours: z.number().int(),
  pay_upi: z.boolean(),
  pay_cod: z.boolean(),
  /** Percent paid by UPI up front on Pay on delivery orders (0 = off). */
  cod_advance_percent: z.number().int().default(0),
  /** The shop's own look; null = the standard look. */
  theme: ThemeSchema.nullish().transform((v) => v ?? null),
  /** What the shop sells; decides whether food-only product details are offered. */
  sells: z.enum(SELLS).default('both'),
  /** false = the shop delivers only to its listed districts; true = every other pincode pays the flat charge. */
  deliver_elsewhere: z.boolean().default(true),
})
export type Shop = z.infer<typeof ShopSchema>

export const SHOP_COLUMNS =
  'slug, tagline, banner_text, city, fssai_no, delivery_note, closed_message, whatsapp, logo_path, is_published, ever_published, accepts_orders, delivery_mode, delivery_fee, min_order, free_delivery_above, lead_time_hours, pay_upi, pay_cod, cod_advance_percent, theme, sells, deliver_elsewhere'

export const shopRules = (s: Shop): ShopRules => ({
  deliveryFee: s.delivery_fee,
  freeDeliveryAbove: s.free_delivery_above,
  minOrder: s.min_order,
})

/** A variant with its offer, and the product it belongs to (for the Pricing and Offers page). */
export const OfferVariantSchema = z.object({
  id: z.string(),
  name: z.string(),
  size_amount: dbAmount.nullable(),
  size_unit: SizeUnitSchema.nullable(),
  price: dbMoney,
  offer_price: dbMoneyNullable,
  offer_label: z.string().nullable(),
  offer_starts_at: z.string().nullable(),
  offer_ends_at: z.string().nullable(),
  products: z.object({
    id: z.string(),
    name: z.string(),
    is_active: z.boolean(),
    sort_order: z.number(),
  }),
})
export type OfferVariant = z.infer<typeof OfferVariantSchema>

export const PublishResultSchema = z.object({
  published: z.boolean(),
  missing: z.array(z.enum(PublishChecklistItems)),
})
export type PublishResult = z.infer<typeof PublishResultSchema>

/** What the owner reads for each thing still missing before the shop can be published. */
export const MISSING_TEXT: Record<(typeof PublishChecklistItems)[number], string> = {
  shop_name: 'Add your shop name in Settings.',
  slug: 'Choose the shop web address.',
  available_variant: 'Add at least one product that is active, available and has a price.',
  whatsapp: 'Add your WhatsApp number below.',
  recovery_email: 'Confirm a recovery email in Account & security.',
  payment_method: 'Turn on pay on delivery, or add your UPI ID and payee name in Settings.',
  fulfilment: 'Choose delivery, pickup or both.',
  plan_active: 'Your plan has ended: renew it in Your plan.',
}

/** The product's online details and pictures. */
export const DetailRowSchema = z.object({ label: z.string(), value: z.string() })
export type DetailRow = z.infer<typeof DetailRowSchema>

export const OnlineDetailsSchema = z.object({
  /** Label + value rows (Fabric: Cotton); missing before the details migration. */
  details: z.array(DetailRowSchema).nullish().transform((v) => v ?? []),
  /** Made to order: ready in this many days (display only). */
  lead_time_days: z.number().int().nullish().transform((v) => v ?? null),
  description: z.string().nullable(),
  ingredients: z.string().nullable(),
  allergens: z.array(z.string()),
  veg_type: z.enum(['veg', 'non_veg', 'egg']).nullable(),
  shelf_life: z.string().nullable(),
  is_available: z.boolean(),
  image_paths: z.array(z.string()),
  nutrition: z.partialRecord(z.enum(NUTRITION_KEYS), z.number()).nullable(),
})
export type OnlineDetails = z.infer<typeof OnlineDetailsSchema>

export const MAX_DETAIL_ROWS = 8

/** The rows as typed -> the rows to save. A row left completely empty is dropped; a half-filled one is an error. */
export function parseDetailRows(rows: DetailRow[]): { ok: true; value: DetailRow[] } | { ok: false; error: string } {
  const out: DetailRow[] = []
  for (const r of rows) {
    const label = r.label.trim()
    const value = r.value.trim()
    if (label === '' && value === '') continue
    if (label === '' || value === '') return { ok: false, error: 'Fill both the name and the value of every detail, or remove the row.' }
    if (label.length > 30) return { ok: false, error: 'A detail name can be up to 30 characters.' }
    if (value.length > 200) return { ok: false, error: 'A detail value can be up to 200 characters.' }
    out.push({ label, value })
  }
  if (out.length > MAX_DETAIL_ROWS) return { ok: false, error: `Up to ${MAX_DETAIL_ROWS} details.` }
  return { ok: true, value: out }
}

/** "Made to order" days as typed: empty = not made to order. */
export function parseLeadDays(text: string): { ok: true; value: number | null } | { ok: false; error: string } {
  const t = text.trim()
  if (t === '') return { ok: true, value: null }
  const n = /^\d{1,2}$/.test(t) ? Number(t) : NaN
  if (!(n >= 1 && n <= 90)) return { ok: false, error: 'Days: a whole number from 1 to 90, or leave empty.' }
  return { ok: true, value: n }
}

/** A product counts as food when any food-only detail is saved; there is no separate flag to keep in sync. */
export function hasFoodDetails(
  d: Pick<OnlineDetails, 'veg_type' | 'ingredients' | 'shelf_life' | 'allergens' | 'nutrition'>,
): boolean {
  return !!(
    d.veg_type ||
    d.ingredients ||
    d.shelf_life ||
    d.allergens.length ||
    (d.nutrition && Object.keys(d.nutrition).length)
  )
}

export type NutritionKey = (typeof NUTRITION_KEYS)[number]
export const NUTRITION_FIELDS: { key: NutritionKey; label: string }[] = [
  { key: 'energy_kcal', label: 'Energy (kcal)' },
  { key: 'protein_g', label: 'Protein (g)' },
  { key: 'carbs_g', label: 'Carbohydrates (g)' },
  { key: 'sugars_g', label: 'Sugars (g)' },
  { key: 'fat_g', label: 'Fat (g)' },
  { key: 'fibre_g', label: 'Fibre (g)' },
  { key: 'sodium_mg', label: 'Sodium (mg)' },
]

/**
 * The nutrition boxes (text per field, blank = not given) as the stored object, or an error naming the first bad field.
 * No box filled = null (nothing shown to customers).
 */
export function parseNutrition(
  draft: Partial<Record<NutritionKey, string>>,
):
  { ok: true; value: Partial<Record<NutritionKey, number>> | null } | { ok: false; error: string } {
  const out: Partial<Record<NutritionKey, number>> = {}
  for (const { key, label } of NUTRITION_FIELDS) {
    const text = (draft[key] ?? '').trim().replace(',', '.')
    if (text === '') continue
    const n = Number(text)
    if (!Number.isFinite(n) || n < 0 || n > 100000)
      return { ok: false, error: `${label}: enter a number from 0 to 100000` }
    out[key] = n
  }
  return { ok: true, value: Object.keys(out).length > 0 ? out : null }
}

/** "nuts, milk , " -> ["nuts", "milk"]; at most 20 as the database allows. */
export function parseAllergens(text: string): string[] {
  return text
    .split(',')
    .map((a) => a.trim())
    .filter(Boolean)
    .slice(0, 20)
}

export const DistrictSchema = z.object({ id: z.number().int(), name: z.string(), state: z.string() })

/** A delivery_areas row with its district (the district is embedded by PostgREST). */
export const DeliveryAreaRowSchema = z.object({
  district_id: z.number().int(),
  fee: dbMoney,
  free_above: dbMoneyNullable,
  pin_districts: z.object({ name: z.string(), state: z.string() }),
})
export type DeliveryAreaRow = z.infer<typeof DeliveryAreaRowSchema>
