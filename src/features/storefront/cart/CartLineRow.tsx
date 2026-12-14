import { formatINR } from '../../../lib/money'
import { variantLabel } from '../../../lib/variants'
import { useAuth } from '../../auth/useAuth'
import { imageUrl } from '../api/storefrontApi'
import { Ico } from '../components/Ico'
import { t } from '../i18n'
import { tp } from '../i18nPages'
import type { PricedLine } from './priceCart'

interface Props {
  line: PricedLine
  onQty: (qty: number) => void
  onRemove: () => void
}

/** One cart line (Figma 869:526): picture, name and option, the line price, a small stepper and the bin. */
export function CartLineRow({ line, onQty, onRemove }: Props) {
  const { client } = useAuth()
  const name = line.product?.name ?? tp('cart.gone')
  const option = line.variant ? variantLabel(line.variant) : ''
  const gone = line.status === 'unavailable'
  const cover = line.product?.image_paths[0]
  const full = option ? `${name} · ${option}` : name
  const step = 'grid h-11 w-11 place-items-center'
  return (
    <li className="flex gap-2 border-b border-border pb-3 last:border-b-0 last:pb-0">
      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-surface-2">
        {cover && (
          <img
            src={imageUrl(client, cover, true)}
            alt=""
            loading="lazy"
            width={160}
            height={160}
            className="h-full w-full object-cover"
          />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p
              className={`break-words font-medium leading-[22px] ${gone ? 'text-muted line-through' : ''}`}
            >
              {name}
            </p>
            {option && <p className="truncate text-[13px] leading-[15.5px] text-muted">{option}</p>}
          </div>
          <button
            type="button"
            aria-label={tp('cart.removeItem', { name: full })}
            onClick={onRemove}
            className="-mr-2 -mt-2 grid h-11 w-11 shrink-0 place-items-center"
          >
            <Ico name="trash" />
          </button>
        </div>
        {line.status === 'priceChanged' && (
          <p className="text-sm text-info-ink">{tp('cart.priceUpdated')}</p>
        )}
        {gone && (
          <p role="alert" className="text-sm text-danger-ink">
            {tp('cart.unavailable')}
          </p>
        )}
        {!gone && (
          <div className="flex items-center justify-between gap-3">
            <p className="text-[15px] font-bold leading-[18px]">
              {formatINR(line.unitPrice * line.qty)}
            </p>
            <div
              role="group"
              aria-label={full}
              className="flex h-9 items-center rounded-lg border border-border px-1"
            >
              <button
                type="button"
                aria-label={t('cart.less', { name: full })}
                className={`${step} -my-1`}
                onClick={() => onQty(line.qty - 1)}
              >
                <Ico name="minus" size={16} />
              </button>
              <span className="w-5 text-center text-[15px] font-semibold tabular-nums">
                {line.qty}
              </span>
              <button
                type="button"
                aria-label={t('cart.more', { name: full })}
                className={`${step} -my-1`}
                disabled={line.variant?.stock_left != null && line.qty >= line.variant.stock_left}
                onClick={() => onQty(line.qty + 1)}
              >
                <Ico name="plus" size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
    </li>
  )
}
