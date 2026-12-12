import { useState } from 'react'
import { BottomSheet, Button, Textarea } from '../../../components/ui'
import { useRateOrder } from '../hooks/useStore'
import { tp } from '../i18nPages'
import type { OrderSummary } from '../types'

/** Stars for a delivered order. The written review shows only when the shop's plan takes it (the database decides). */
export function RateSheet({ order, slug, onClose }: { order: OrderSummary; slug: string; onClose: () => void }) {
  const [stars, setStars] = useState(order.rating ?? 0)
  const [text, setText] = useState(order.review ?? '')
  const rate = useRateOrder(slug)
  const submit = () =>
    rate.mutate({ p_order_id: order.id, p_rating: stars, p_review: order.can_write_review ? text.trim() || null : null }, { onSuccess: onClose })

  return (
    <BottomSheet open onClose={onClose} title={tp('rate.title', { no: order.order_no })}>
      <div className="flex flex-col gap-4 p-4">
        <div role="radiogroup" aria-label={tp('rate.stars')} className="flex justify-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={stars === n}
              aria-label={tp('rate.star', { n })}
              onClick={() => setStars(n)}
              className="grid h-11 w-11 place-items-center text-4xl leading-none"
            >
              <span aria-hidden className={n <= stars ? 'text-warning' : 'text-border-strong'}>★</span>
            </button>
          ))}
        </div>
        {order.can_write_review && (
          <Textarea label={tp('rate.review')} value={text} maxLength={1000} placeholder={tp('rate.placeholder')} onChange={(e) => setText(e.target.value)} />
        )}
        <Button disabled={stars === 0 || rate.isPending} onClick={submit}>{tp('rate.submit')}</Button>
      </div>
    </BottomSheet>
  )
}
