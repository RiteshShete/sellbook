import { useOrderReview } from '../hooks/useOrderReview'

/** "Rated 4 of 5" and the written review, once the customer has rated a delivered order. */
export function OrderReviewLine({ orderId, delivered }: { orderId: string; delivered: boolean }) {
  const review = useOrderReview(orderId, delivered)
  if (!review.data) return null
  return (
    <div className="rounded-xl bg-surface-2 p-3 text-sm">
      <p className="font-medium">
        <span aria-hidden className="text-warning">{'★'.repeat(review.data.rating)}</span>
        <span aria-hidden className="text-border-strong">{'★'.repeat(5 - review.data.rating)}</span>
        <span className="sr-only">Customer rated {review.data.rating} out of 5</span>
      </p>
      {review.data.review && <p className="mt-1 whitespace-pre-wrap break-words">{review.data.review}</p>}
    </div>
  )
}
