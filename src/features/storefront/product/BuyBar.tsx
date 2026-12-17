import { Link } from 'react-router-dom'
import { toast } from '../../../components/ui'
import { cartCount } from '../cart/cartStore'
import { useCart } from '../cart/useCart'
import { t } from '../i18n'
import { tp } from '../i18nPages'
import { storefrontPath } from '../paths'
import type { StoreProduct, StoreVariant } from '../types'

/**
 * The bar fixed to the bottom of the product page: "Add to cart", which becomes "- 1 +" once the chosen option is in the
 * cart, and "View cart" beside it as soon as the cart has anything (the price sits under the product name, where it can
 * not be mistaken for a total). No option chosen yet: the button asks for one.
 */
export function BuyBar({
  slug,
  product,
  variant,
}: {
  slug: string
  product: StoreProduct
  variant: StoreVariant | undefined
}) {
  const { cart, add, set } = useCart(slug)
  const qty = variant ? (cart.lines.find((l) => l.variantId === variant.id)?.qty ?? 0) : 0
  const step = 'grid h-11 w-11 place-items-center'
  const inCart = cartCount(cart)
  const control = inCart > 0 ? 'w-36 shrink-0' : 'w-full'
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
      <div className="mx-auto flex max-w-2xl items-center gap-3">
        {!product.is_available || variant?.stock_left === 0 ? (
          <p className="min-h-11 w-36 shrink-0 content-center font-medium">{t('product.soldOut')}</p>
        ) : qty > 0 && variant ? (
          <div
            role="group"
            aria-label={product.name}
            className={`flex min-h-11 items-center justify-between rounded-xl bg-primary px-1 text-2xl font-medium text-primary-fg ${control}`}
          >
            <button
              type="button"
              className={step}
              aria-label={tp('product.less')}
              onClick={() => set(variant.id, qty - 1, variant.effective_price)}
            >
              -
            </button>
            <span className="tabular-nums" aria-live="polite">
              {qty}
            </span>
            <button
              type="button"
              className={step}
              aria-label={tp('product.more')}
              disabled={variant.stock_left != null && qty >= variant.stock_left}
              onClick={() => set(variant.id, qty + 1, variant.effective_price, variant.stock_left ?? undefined)}
            >
              +
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={!variant}
            onClick={() => {
              if (!variant) return
              add(variant.id, variant.effective_price, 1, variant.stock_left ?? undefined)
              toast.success(t('product.added'))
            }}
            className={`inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-fg disabled:bg-primary-disabled disabled:text-disabled-fg ${control}`}
          >
            {variant ? tp('product.add') : tp('product.chooseOption')}
          </button>
        )}
        {inCart > 0 && (
          <Link
            to={storefrontPath(slug, 'cart')}
            className="inline-flex min-h-11 min-w-0 flex-1 items-center justify-center rounded-xl border border-teal px-3 text-sm font-semibold"
          >
            {t('cart.view')} ({inCart})
          </Link>
        )}
      </div>
    </div>
  )
}
