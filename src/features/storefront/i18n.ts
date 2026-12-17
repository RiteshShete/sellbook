/**
 * Every customer-facing string goes through t() from day one. English now; Marathi arrives later as a second
 * dictionary (the wording needs the owner's review). `{name}` placeholders are filled from the second argument.
 */
const en = {
  loading: 'Loading',
  'shop.back': 'Back to the shop',
  'account.title': 'Your account',
  'shop.notFound.title': 'Shop not found',
  'shop.notFound.body': 'Check the link, or ask the shop to send it again.',
  'shop.closed': 'Not taking orders right now',
  'shop.minOrder': 'Minimum order {amount}',
  'shop.freeFrom': 'Free delivery from {amount}',
  'shop.fssai': 'FSSAI {no}',
  'catalog.search': 'Search products',
  'catalog.categories': 'Categories',
  'catalog.all': 'All',
  'catalog.other': 'Other',
  'catalog.empty.title': 'No products yet',
  'catalog.empty.body': 'This shop has not added products yet. Please check again soon.',
  'catalog.noMatch': 'No product matches your search.',
  'product.soldOut': 'Sold out',
  'product.veg': 'Vegetarian',
  'product.nonVeg': 'Non-vegetarian',
  'product.egg': 'Contains egg',
  'product.quickAdd': 'Add {name} to cart',
  'product.added': 'Added to your cart',
  'catalog.more': 'Show more',
  'catalog.offers': 'Offers',
  'product.options': '{n} options',
  'product.chooseShort': 'Options',
  'cart.add': 'Add',
  'cart.view': 'View cart',
  'shop.whatsapp': 'Message the shop on WhatsApp',
  'cart.items': '{n} items',
  'cart.remove': 'Remove',
  'cart.less': 'One less {name}',
  'cart.more': 'One more {name}',
  'steps.label': 'Order steps',
  'steps.done': 'Step {n} done',
} as const

export type StringKey = keyof typeof en

export function t(key: StringKey, vars: Record<string, string | number> = {}): string {
  return en[key].replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in vars ? String(vars[name]) : whole,
  )
}
