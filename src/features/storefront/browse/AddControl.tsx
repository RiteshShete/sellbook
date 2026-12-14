import { Link } from 'react-router-dom'
import { toast } from '../../../components/ui'
import { useCart } from '../cart/useCart'
import { t } from '../i18n'
import { storefrontPath } from '../paths'
import type { StoreProduct } from '../types'

const SIZE = { md: 'h-9 w-[134px] text-xl', sm: 'h-[33px] w-[122px] text-lg' }

/**
 * The pill under a product (Figma 869:161): "Add", then "- 1 +" once it is in the cart. A product with several
 * options opens its page instead (the choice is made there); a sold-out one says so. Hit areas are 44 px tall.
 */
export function AddControl({
  slug,
  product,
  size = 'md',
}: {
  slug: string
  product: StoreProduct
  size?: 'md' | 'sm'
}) {
  const { cart, add, set } = useCart(slug)
  const only = product.variants.length === 1 ? product.variants[0] : undefined
  const pill = `flex items-center justify-center rounded-full border font-medium ${SIZE[size]}`
  const wrap = 'flex min-h-11 items-center justify-center'
  if (!product.is_available) {
    return (
      <div className={wrap}>
        <span className={`${pill} border-border-strong text-muted`}>{t('product.soldOut')}</span>
      </div>
    )
  }
  if (!only) {
    return (
      <div className={wrap}>
        <Link
          to={`${storefrontPath(slug)}/${product.id}`}
          className={`${pill} border-teal text-teal`}
        >
          {t('product.chooseShort')}
        </Link>
      </div>
    )
  }
  const qty = cart.lines.find((l) => l.variantId === only.id)?.qty ?? 0
  if (qty === 0) {
    return (
      <div className={wrap}>
        <button
          type="button"
          aria-label={t('product.quickAdd', { name: product.name })}
          onClick={() => {
            add(only.id, only.effective_price, 1, only.stock_left ?? undefined)
            toast.success(t('product.added'))
          }}
          className={`${pill} border-teal text-teal active:opacity-80`}
        >
          {t('cart.add')}
        </button>
      </div>
    )
  }
  const step = 'grid h-11 w-11 place-items-center'
  return (
    <div className={wrap}>
      <div
        role="group"
        aria-label={product.name}
        className={`${pill} justify-between border-teal px-1 text-teal`}
      >
        <button
          type="button"
          className={step}
          aria-label={t('cart.less', { name: product.name })}
          onClick={() => set(only.id, qty - 1, only.effective_price)}
        >
          -
        </button>
        <span className="tabular-nums" aria-live="polite">
          {qty}
        </span>
        <button
          type="button"
          className={step}
          aria-label={t('cart.more', { name: product.name })}
          disabled={only.stock_left != null && qty >= only.stock_left}
          onClick={() => set(only.id, qty + 1, only.effective_price, only.stock_left ?? undefined)}
        >
          +
        </button>
      </div>
    </div>
  )
}
