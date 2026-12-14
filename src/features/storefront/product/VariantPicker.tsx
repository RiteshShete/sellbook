import { formatINR } from '../../../lib/money'
import { variantLabel } from '../../../lib/variants'
import { tp } from '../i18nPages'
import type { StoreVariant } from '../types'

/** Choose one variant (Figma 869:383, the size row): round-ended chips, the chosen one filled. A radio group underneath. */
export function VariantPicker({
  variants,
  value,
  onChange,
}: {
  variants: StoreVariant[]
  value: string | null
  onChange: (id: string) => void
}) {
  const left = variants.find((v) => v.id === value)?.stock_left ?? null
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-base font-medium leading-5 text-muted">
        {tp('product.chooseOption')}
      </legend>
      <div className="flex flex-wrap gap-3">
        {variants.map((v) => {
          const on = v.effective_price < v.price
          const chosen = value === v.id
          const soldOut = v.stock_left === 0
          return (
            <label
              key={v.id}
              className={`flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-full border px-4 text-base font-medium focus-within:ring-2 focus-within:ring-teal ${chosen ? 'border-teal bg-teal text-on-accent' : 'border-border-strong text-text'} ${soldOut ? 'opacity-50' : ''}`}
            >
              <input
                type="radio"
                name="variant"
                className="sr-only"
                checked={chosen}
                disabled={soldOut}
                onChange={() => onChange(v.id)}
              />
              <span>{variantLabel(v)}</span>
              <span className="flex items-center gap-1">
                {on && (
                  <s className={`text-sm font-normal ${chosen ? 'opacity-80' : 'text-muted'}`}>
                    {formatINR(v.price)}
                  </s>
                )}
                <span>{soldOut ? tp('product.optionSoldOut') : formatINR(v.effective_price)}</span>
              </span>
            </label>
          )
        })}
      </div>
      {left !== null && left > 0 && left <= 5 && (
        <p role="status" className="text-sm font-medium text-danger-ink">
          {tp('product.onlyLeft', { n: left })}
        </p>
      )}
    </fieldset>
  )
}
