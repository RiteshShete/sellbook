import { formatINR } from '../../../lib/money'
import { toast } from '../../../components/ui'
import { useCart } from '../cart/useCart'
import { t } from '../i18n'
import { tp } from '../i18nPages'
import type { StoreProduct, StoreVariant } from '../types'

/**
 * The bar fixed to the bottom of the product page (Figma 869:383): the price on a green tag, then "Add to cart", which
 * becomes "- 1 +" once the chosen option is in the cart. No option chosen yet: the button asks for one.
 */
export function BuyBar({
  slug,
  product,
  variant,
  from,
}: {
  slug: string
  product: StoreProduct
  variant: StoreVariant | undefined
  from: number | null
}) {
  const { cart, add, set } = useCart(slug)
  const price = variant?.effective_price ?? from
  const list = variant ? variant.price : null
  const qty = variant ? (cart.lines.find((l) => l.variantId === variant.id)?.qty ?? 0) : 0
  const step = 'grid h-11 w-11 place-items-center'
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
        <p className="flex min-w-0 items-center gap-1.5">
          {price !== null && (
            <span className="rounded-md bg-success px-[3px] text-[27px] font-semibold leading-[33px] text-on-success">
              {formatINR(price)}
            </span>
          )}
          {price !== null && list !== null && list > price && (
            <s className="text-[21px] leading-[33px] text-muted">{formatINR(list)}</s>
          )}
        </p>
        {!product.is_available || variant?.stock_left === 0 ? (
          <p className="font-medium">{t('product.soldOut')}</p>
        ) : qty > 0 && variant ? (
          <div
            role="group"
            aria-label={product.name}
            className="flex min-h-11 w-40 items-center justify-between rounded-xl bg-primary px-1 text-2xl font-medium text-primary-fg"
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
            className="inline-flex min-h-11 w-40 items-center justify-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-fg disabled:bg-primary-disabled disabled:text-disabled-fg"
          >
            {variant ? tp('product.add') : tp('product.chooseOption')}
          </button>
        )}
      </div>
    </div>
  )
}
