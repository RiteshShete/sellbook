import { Suspense, useEffect, type ReactNode } from 'react'
import { Link, Outlet, useMatches, useParams } from 'react-router-dom'
import { themeStyle, type Theme } from '../../lib/shopTheme'
import { useShopFonts } from '../../lib/useShopFonts'
import { RESERVED_SLUGS } from '../../lib/slug'
import { Skeleton } from '../../components/ui'
import { rememberShop } from '../auth/lastShop'
import { ShopNotFound } from './components/ShopNotFound'
import { StoreBar } from './components/StoreBar'
import { useStoreShop } from './hooks/useStore'
import { t } from './i18n'
import { storefrontPath } from './paths'

/** Keeps search engines away from pages that are personal (login, account, cart...). */
export function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])
}

/** The page every storefront account screen sits in: a narrow centred column. */
export function StoreShell({ title, children }: { title: string; children: ReactNode }) {
  const { slug = '' } = useParams()
  useNoIndex()
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-3.5rem)] max-w-sm flex-col justify-center gap-5 px-6 py-8">
      <h1 className="font-display text-3xl">{title}</h1>
      {children}
      <Link
        to={storefrontPath(slug)}
        className="inline-flex min-h-11 items-center font-medium underline underline-offset-4"
      >
        {t('shop.back')}
      </Link>
    </main>
  )
}

/**
 * The shop's own look, beyond the colour variables on the wrapper: the fonts it chose (see useShopFonts) and the page
 * background behind and around it (overscroll, the browser's form controls). All of it is put back when the customer
 * leaves the shop.
 */
function useShopLook(theme: Theme | undefined) {
  useShopFonts(theme?.fonts)
  useEffect(() => {
    if (!theme) return
    const { documentElement: html, body } = document
    const before = { bg: body.style.backgroundColor, scheme: html.style.colorScheme }
    body.style.backgroundColor = theme.colors.background
    html.style.colorScheme = theme.mode
    return () => {
      body.style.backgroundColor = before.bg
      html.style.colorScheme = before.scheme
    }
  }, [theme])
}

/** The page frame of one shop: its look (if it has chosen one), the header and the page. */
function ShopFrame({ slug }: { slug: string }) {
  const theme = useStoreShop(slug).data?.theme
  useShopLook(theme)
  // The redesigned shop pages draw their own bar (a title and a back arrow); the rest use the shop-name bar.
  const ownBar = useMatches().some((m) => (m.handle as { ownBar?: boolean } | undefined)?.ownBar)
  return (
    <div
      className={`min-h-dvh bg-bg${theme ? ' shop-theme' : ''}`}
      data-shop-mode={theme?.mode}
      style={themeStyle(theme)}
    >
      {!ownBar && <StoreBar slug={slug} />}
      <Suspense fallback={<Skeleton className="m-4 h-40" />}>
        <Outlet />
      </Suspense>
    </div>
  )
}

export function StorefrontLayout() {
  const { slug = '' } = useParams()
  const reserved = RESERVED_SLUGS.includes(slug)
  useEffect(() => {
    if (slug && !reserved) rememberShop(slug)
  }, [slug, reserved])
  // A reserved word (login, admin, ...) is never a shop: say so without asking the server anything.
  if (reserved) return <ShopNotFound />
  return <ShopFrame slug={slug} />
}
