import type { ComponentType } from 'react'
import { Navigate, type RouteObject } from 'react-router-dom'
import { ShopNotFound } from './components/ShopNotFound'
import { StorefrontLayout } from './StorefrontLayout'

/** The storefront is built into the app only when the build variable is "true" (the kill switch, STOREFRONT_PLAN 14.3). */
export const STOREFRONT_ENABLED = import.meta.env.VITE_STOREFRONT_ENABLED === 'true'

/** These pages draw their own top bar (StoreBar), so the layout does not add one. */
const OWN_BAR = { ownBar: true }

function lazyStore<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  return async () => ({ Component: (await load())[name] })
}

/**
 * Public customer routes under /<shop>. Every page is its own lazy chunk, so a visitor downloads only what they open.
 * Owner routes are declared with fixed first segments (reserved shop addresses), so they never reach this tree.
 */
export const storefrontRoutes: RouteObject[] = [
  {
    path: '/:slug',
    element: <StorefrontLayout />,
    children: [
      { index: true, element: <Navigate to="products" replace /> },
      {
        path: 'products',
        handle: OWN_BAR,
        lazy: lazyStore(() => import('./browse/StoreCatalogPage'), 'StoreCatalogPage'),
      },
      {
        path: 'products/:productId',
        handle: OWN_BAR,
        lazy: lazyStore(() => import('./product/StoreProductPage'), 'StoreProductPage'),
      },
      {
        path: 'cart',
        handle: OWN_BAR,
        lazy: lazyStore(() => import('./cart/CartPage'), 'CartPage'),
      },
      {
        path: 'checkout',
        handle: OWN_BAR,
        lazy: lazyStore(() => import('./checkout/CheckoutPage'), 'CheckoutPage'),
      },
      { path: 'orders', handle: OWN_BAR, lazy: lazyStore(() => import('./track/OrdersPage'), 'OrdersPage') },
      {
        path: 'orders/:orderId/placed',
        handle: OWN_BAR,
        lazy: lazyStore(() => import('./track/OrderPlacedPage'), 'OrderPlacedPage'),
      },
      { path: 'orders/:orderId', handle: OWN_BAR, lazy: lazyStore(() => import('./track/OrderPage'), 'OrderPage') },
      { path: 'login', lazy: lazyStore(() => import('./auth/StoreLoginPage'), 'StoreLoginPage') },
      {
        path: 'signup',
        lazy: lazyStore(() => import('./auth/StoreSignupPage'), 'StoreSignupPage'),
      },
      {
        path: 'forgot',
        lazy: lazyStore(() => import('./auth/StoreForgotPage'), 'StoreForgotPage'),
      },
      {
        path: 'account',
        lazy: lazyStore(() => import('./auth/StoreAccountPage'), 'StoreAccountPage'),
      },
      { path: '*', element: <ShopNotFound /> },
    ],
  },
]
