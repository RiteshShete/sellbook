import { Ico } from '../components/Ico'
import { tp } from '../i18nPages'
import type { CustomerOrder } from '../types'
import { orderEnding, orderSteps } from './timeline'

/** Placed, Confirmed, Ready, Delivered (Figma 874:121), or how the order ended (the shop's reason is shown by the order page). */
export function StatusTimeline({ order }: { order: Pick<CustomerOrder, 'status' | 'confirmation_status'> }) {
  const ending = orderEnding(order)
  if (ending) {
    return (
      <p role="status" className="rounded-xl bg-danger-soft px-3 py-2 font-medium text-danger-ink">
        {tp(ending === 'declined' ? 'order.declined' : 'order.cancelled')}
      </p>
    )
  }
  return (
    <ol className="flex" aria-label={tp('order.progress')}>
      {orderSteps(order).map((s, i) => (
        <li key={s.key} className="relative flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center" aria-current={s.state === 'current' ? 'step' : undefined}>
          {i > 0 && <span aria-hidden className="absolute left-[-50%] right-[50%] top-3 h-0.5 bg-border" />}
          <span
            className={`relative grid h-[26px] w-[26px] place-items-center rounded-full ${s.state === 'done' ? 'bg-success text-on-success' : s.state === 'current' ? 'border-[1.5px] border-text bg-surface' : 'border border-border-strong bg-surface'}`}
          >
            {s.state === 'done' && <Ico name="check" size={14} />}
          </span>
          <span className={`text-xs ${s.state === 'todo' ? 'font-medium text-muted' : 'font-semibold'}`}>{tp(`order.step.${s.key}`)}</span>
          <span className="sr-only">{tp(`order.state.${s.state}`)}</span>
        </li>
      ))}
    </ol>
  )
}
