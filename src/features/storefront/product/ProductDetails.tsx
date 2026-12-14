import type { ReactNode } from 'react'
import { formatINR } from '../../../lib/money'
import { Ico } from '../components/Ico'
import { t } from '../i18n'
import { tp } from '../i18nPages'
import type { StoreProduct, StoreShop } from '../types'

const NUTRITION_LABELS: Record<string, string> = {
  energy_kcal: 'Energy (kcal)',
  protein_g: 'Protein (g)',
  carbs_g: 'Carbohydrates (g)',
  sugars_g: 'Sugars (g)',
  fat_g: 'Fat (g)',
  fibre_g: 'Fibre (g)',
  sodium_mg: 'Sodium (mg)',
}

function Row({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details
      open={open}
      className="group border-b border-border px-3 pb-3 last:border-b-0 last:pb-0"
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-medium leading-[22px] [&::-webkit-details-marker]:hidden">
        {title}
        <Ico name="caret-down" size={22} className="transition-transform group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-1 text-sm leading-4 text-muted">{children}</div>
    </details>
  )
}

/** The details card (Figma 869:383): the description, then one folding row each for what the product has to say. */
export function ProductDetails({ product, shop }: { product: StoreProduct; shop: StoreShop }) {
  const nutrition = Object.entries(product.nutrition ?? {})
  const terms = [
    shop.min_order > 0 ? t('shop.minOrder', { amount: formatINR(shop.min_order) }) : null,
    shop.free_delivery_above !== null
      ? t('shop.freeFrom', { amount: formatINR(shop.free_delivery_above) })
      : null,
    shop.delivery_note,
  ].filter((x): x is string => Boolean(x))
  const details = product.details ?? []
  const rows: { title: string; body: ReactNode }[] = [
    ...(details.length > 0
      ? [
          {
            title: tp('product.detailsTitle'),
            body: (
              <dl>
                {details.map((d) => (
                  <div key={d.label} className="flex justify-between gap-3 border-b border-border py-1 last:border-b-0">
                    <dt>{d.label}</dt>
                    <dd className="text-right text-text">{d.value}</dd>
                  </div>
                ))}
              </dl>
            ),
          },
        ]
      : []),
    ...(product.ingredients
      ? [{ title: tp('product.ingredients'), body: <p>{product.ingredients}</p> }]
      : []),
    ...(nutrition.length > 0
      ? [
          {
            title: tp('product.nutrition'),
            body: (
              <table className="w-full text-sm">
                <tbody>
                  {nutrition.map(([k, v]) => (
                    <tr key={k} className="border-b border-border last:border-b-0">
                      <th scope="row" className="py-1 text-left font-normal">
                        {NUTRITION_LABELS[k] ?? k}
                      </th>
                      <td className="py-1 text-right text-text">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ),
          },
        ]
      : []),
    ...(product.allergens.length > 0
      ? [{ title: tp('product.allergens'), body: <p>{product.allergens.join(', ')}</p> }]
      : []),
    ...(product.shelf_life
      ? [{ title: tp('product.shelfLife'), body: <p>{product.shelf_life}</p> }]
      : []),
    ...(terms.length > 0 ? [{ title: 'Delivery', body: <p>{terms.join(' · ')}</p> }] : []),
  ]
  if (!product.description && rows.length === 0) return null
  return (
    <section
      className="flex flex-col gap-3 rounded-2xl border border-border bg-surface py-4"
      aria-label={'Product description'}
    >
      {product.description && (
        <div className="flex flex-col gap-1.5 px-3">
          <h2 className="font-medium leading-[22px]">{'Product description'}</h2>
          <p className="whitespace-pre-line text-sm leading-4 tracking-[-0.2px] text-muted">
            {product.description}
          </p>
        </div>
      )}
      {rows.map((r, n) => (
        <Row key={r.title} title={r.title} open={n === 0 && !product.description}>
          {r.body}
        </Row>
      ))}
    </section>
  )
}
