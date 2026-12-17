import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { toWaMeLink } from '../../../lib/phone'
import { useAuth } from '../../auth/useAuth'
import { imageUrl } from '../api/storefrontApi'
import { cartCount } from '../cart/cartStore'
import { useCart } from '../cart/useCart'
import { useStoreShop } from '../hooks/useStore'
import { t } from '../i18n'
import { storefrontPath } from '../paths'
import { Ico } from './Ico'

interface Props {
  slug: string
  /** An inner page: a back arrow and this title instead of the shop name. */
  title?: string
  /** Where the arrow goes: an address, or a function (the checkout steps go back inside the page). */
  back?: string | (() => void)
  /** The bag with the count. The cart page leaves it out, as in the design. */
  cart?: boolean
  /** The shop name is the page's main heading (the catalogue); inner pages use their title instead. */
  h1?: boolean
}

/** The shop name as the page's main heading on the catalogue, plain markup everywhere else. */
const ShopName = ({ h1, children }: { h1: boolean; children: ReactNode }) =>
  h1 ? <h1 className="min-w-0 font-normal">{children}</h1> : <>{children}</>

/** The shop's top bar (Figma 869:161 and the inner pages): the shop name or a back arrow with the title, bag, account. */
export function StoreBar({ slug, title, back, cart = true, h1 = false }: Props) {
  const shop = useStoreShop(slug)
  const { client } = useAuth()
  const { cart: lines } = useCart(slug)
  const count = cartCount(lines)
  const logo = shop.data?.logo_path
  const wa = shop.data?.whatsapp ? toWaMeLink(shop.data.whatsapp, `Hi ${shop.data.name}`) : null
  const arrow = 'grid h-11 w-11 place-items-center -ml-3'
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex min-h-14 max-w-2xl items-center justify-between gap-2 px-4">
        {back !== undefined ? (
          <div className="flex min-w-0 items-center gap-1.5">
            {typeof back === 'string' ? (
              <Link to={back} className={arrow} aria-label={t('shop.back')}>
                <Ico name="back" />
              </Link>
            ) : (
              <button type="button" onClick={back} className={arrow} aria-label={t('shop.back')}>
                <Ico name="back" />
              </button>
            )}
            <h1 className="-ml-2 min-w-0 truncate font-display text-base font-normal tracking-[-0.4px]">
              {title}
            </h1>
          </div>
        ) : (
          <ShopName h1={h1}>
            <Link
              to={storefrontPath(slug)}
              className="flex min-w-0 items-center gap-2 font-display text-xl tracking-[-0.4px]"
            >
              {logo && (
                <img
                  src={imageUrl(client, logo)}
                  alt=""
                  className="h-8 w-8 shrink-0 rounded-lg object-cover"
                />
              )}
              <span className="truncate">{shop.data?.name || slug}</span>
            </Link>
          </ShopName>
        )}
        <nav className="flex shrink-0 items-center" aria-label="Shop">
          {wa && (
            <a
              href={wa}
              target="_blank"
              rel="noreferrer"
              className="grid h-11 w-11 place-items-center"
              aria-label={t('shop.whatsapp')}
            >
              {/* the real WhatsApp logo, in its own colours (not a themed icon) */}
              <img src={`${import.meta.env.BASE_URL}store/whatsapp.svg`} alt="" width={28} height={28} />
            </a>
          )}
          {cart && (
            <Link
              to={storefrontPath(slug, 'cart')}
              className="relative grid h-11 w-11 place-items-center"
              aria-label={`${t('cart.view')}${count > 0 ? `, ${t('cart.items', { n: count })}` : ''}`}
            >
              <Ico name="handbag" />
              {count > 0 && (
                <span
                  key={count}
                  className="bump absolute right-1 top-2 grid h-4 min-w-4 place-items-center rounded-full bg-teal px-0.5 text-xs leading-4 text-on-accent"
                >
                  {count}
                </span>
              )}
            </Link>
          )}
          <Link
            to={storefrontPath(slug, 'account')}
            className="grid h-11 w-11 place-items-center"
            aria-label={t('account.title')}
          >
            <Ico name="user" />
          </Link>
        </nav>
      </div>
    </header>
  )
}

/** A page that brings its own bar (the redesigned shop pages): the bar, then the content column. */
export function StorePage({
  children,
  className = '',
  ...bar
}: Props & { children: ReactNode; className?: string }) {
  return (
    <>
      <StoreBar {...bar} />
      <main className={`mx-auto flex w-full max-w-2xl flex-col ${className}`}>{children}</main>
    </>
  )
}
