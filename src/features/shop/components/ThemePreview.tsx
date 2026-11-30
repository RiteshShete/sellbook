import { Button } from '../../../components/ui'
import { themeStyle, type Theme } from '../../../lib/shopTheme'
import { useShopFonts } from '../../../lib/useShopFonts'
import { StoreProductCard } from '../../storefront/browse/StoreProductCard'
import { StorefrontCatalogSchema } from '../../storefront/contract'

const variant = (id: string, price: string, offer: string | null) => ({
  id,
  name: '500 g',
  size_amount: null,
  size_unit: null,
  price,
  effective_price: offer ?? price,
  offer_price: offer,
  offer_label: offer ? 'Festive offer' : null,
  offer_ends_at: null,
})
const sample = (id: string, name: string, v: ReturnType<typeof variant>) => ({
  id,
  category_id: null,
  name,
  description: null,
  ingredients: null,
  nutrition: null,
  allergens: [],
  veg_type: 'veg',
  shelf_life: null,
  is_available: true,
  image_paths: [],
  variants: [v],
})

/** Two sample products for the preview (the real product card renders them, so the preview cannot drift from the shop). */
const SAMPLES = StorefrontCatalogSchema.parse({
  categories: [],
  products: [
    sample(
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
      'Besan Ladoo',
      variant('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1', '160.00', '140.00'),
    ),
    sample(
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2',
      'Chakli',
      variant('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', '90.00', null),
    ),
  ],
}).products

/** A small shop page drawn with the look being edited. Not interactive (`inert`): it is a picture of the page. */
export function ThemePreview({
  theme,
  shopName,
  slug,
}: {
  theme: Theme
  shopName: string
  slug: string
}) {
  useShopFonts(theme.fonts)
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium text-muted">Preview of your shop page</p>
      <div
        className="shop-theme overflow-hidden rounded-2xl border border-border-strong"
        data-shop-mode={theme.mode}
        style={themeStyle(theme)}
        inert
      >
        <div className="border-b border-border bg-surface px-4 py-3">
          <span className="font-display text-xl">{shopName || 'Your shop'}</span>
        </div>
        <div className="flex flex-col gap-3 p-4">
          <p className="rounded-xl bg-info-soft px-3 py-2 text-sm text-info-ink">
            Free delivery above ₹500
          </p>
          <ul className="grid grid-cols-2 gap-3">
            {SAMPLES.map((p) => (
              <StoreProductCard key={p.id} slug={slug} product={p} />
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button type="button" tabIndex={-1}>
              Add to cart
            </Button>
            <Button type="button" disabled tabIndex={-1}>
              Unavailable
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
