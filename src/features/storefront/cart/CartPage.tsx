import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button, EmptyState, ErrorState, Skeleton } from '../../../components/ui'
import { formatINR } from '../../../lib/money'
import { toWaMeLink } from '../../../lib/phone'
import { fulfilmentOptions } from '../checkout/validate'
import { Ico } from '../components/Ico'
import { ShopNotFound } from '../components/ShopNotFound'
import { StepDots } from '../components/StepDots'
import { StorePage } from '../components/StoreBar'
import { useStoreCatalog, useStoreShop } from '../hooks/useStore'
import { t } from '../i18n'
import { tp } from '../i18nPages'
import { storefrontPath } from '../paths'
import { CartLineRow } from './CartLineRow'
import { CartTotals } from './CartTotals'
import { estimateTotals, priceCart } from './priceCart'
import { useCart } from './useCart'

/** /<shop>/cart: what is in the cart, with what changed since it was added, and the estimated total (Figma 869:526). */
export function CartPage() {
  const { slug = '' } = useParams()
  const navigate = useNavigate()
  const shop = useStoreShop(slug)
  const catalog = useStoreCatalog(slug)
  const { cart, set, remove } = useCart(slug)
  const bar = { slug, title: 'Cart', back: storefrontPath(slug), cart: false }

  if (shop.isPending || catalog.isPending)
    return (
      <StorePage {...bar}>
        <Skeleton className="m-4 h-60" />
      </StorePage>
    )
  if (shop.isError || catalog.isError) {
    return (
      <StorePage {...bar}>
        <div className="p-4">
          <ErrorState
            error={shop.error ?? catalog.error}
            onRetry={() => void Promise.all([shop.refetch(), catalog.refetch()])}
          />
        </div>
      </StorePage>
    )
  }
  if (!shop.data || !catalog.data) return <ShopNotFound />
  if (cart.lines.length === 0) {
    return (
      <StorePage {...bar}>
        <EmptyState
          title={tp('cart.empty')}
          description={tp('cart.emptyBody')}
          action={
            <Link to={storefrontPath(slug)} className="font-medium underline underline-offset-4">
              {t('shop.back')}
            </Link>
          }
        />
      </StorePage>
    )
  }

  const lines = priceCart(cart, catalog.data)
  const fulfilment = fulfilmentOptions(shop.data)[0] ?? 'delivery'
  const totals = estimateTotals(lines, shop.data, fulfilment)
  const unavailable = lines.filter((l) => l.status === 'unavailable')
  const free = shop.data.free_delivery_above
  const toFree =
    free !== null && fulfilment === 'delivery' && totals.subtotal < free
      ? free - totals.subtotal
      : 0
  const toMin = totals.belowMinimum ? shop.data.min_order - totals.subtotal : 0
  const blocked = !shop.data.accepts_orders || unavailable.length > 0 || totals.belowMinimum
  const wa = shop.data.whatsapp ? toWaMeLink(shop.data.whatsapp, `Hi ${shop.data.name}`) : null
  const outline =
    'flex min-h-11 items-center justify-center gap-2 rounded-xl border border-teal px-4 font-medium'

  function proceed() {
    // The customer has now seen the new prices: remember them, so "price updated" is not shown twice.
    for (const l of lines) if (l.status === 'priceChanged') set(l.variantId, l.qty, l.unitPrice)
    void navigate(storefrontPath(slug, 'checkout'))
  }

  return (
    <StorePage {...bar} className="gap-4 px-4 pb-10 pt-4">
      <StepDots current={1} />
      <ul className="flex flex-col gap-3 rounded-2xl border border-border bg-surface px-3 py-4">
        {lines.map((l) => (
          <CartLineRow
            key={l.variantId}
            line={l}
            onQty={(q) => set(l.variantId, q, l.unitPrice, l.variant?.stock_left ?? undefined)}
            onRemove={() => remove(l.variantId)}
          />
        ))}
      </ul>
      <CartTotals totals={totals} />
      <p className="text-sm text-muted">{tp('cart.finalNote')}</p>
      {toFree > 0 && (
        <p className="rounded-xl bg-info-soft px-3 py-2 text-sm text-info-ink">
          {tp('cart.freeHint', { amount: formatINR(toFree) })}
        </p>
      )}
      {toMin > 0 && (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger-ink">
          {tp('cart.minHint', { amount: formatINR(toMin) })}
        </p>
      )}
      {!shop.data.accepts_orders && (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger-ink">
          {tp('cart.closed')}
        </p>
      )}
      {unavailable.length > 0 && (
        <Button
          variant="secondary"
          block
          onClick={() => unavailable.forEach((l) => remove(l.variantId))}
        >
          {tp('cart.removeUnavailable')}
        </Button>
      )}
      <div className={`grid gap-4 ${wa ? 'grid-cols-2' : ''}`}>
        {wa && (
          <a href={wa} target="_blank" rel="noreferrer" className={outline}>
            <Ico name="chat" size={20} />
            {'Contact Shop'}
          </a>
        )}
        <Link to={storefrontPath(slug)} className={outline}>
          <Ico name="handbag" />
          {tp('cart.keepShopping')}
        </Link>
      </div>
      <Button block disabled={blocked} onClick={proceed}>
        {tp('cart.checkout')}
      </Button>
    </StorePage>
  )
}
