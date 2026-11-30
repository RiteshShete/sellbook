import { useState } from 'react'
import { usePlan } from '../plan/hooks/usePlan'
import { useOnbLang, type OnbKey } from './i18n'

const FIRST_ORDERS = 3 // tips are for an owner's first few orders only

function wasHidden(id: string): boolean {
  try {
    return localStorage.getItem(`sellbook.tip.${id}`) === '1'
  } catch {
    return false
  }
}

/** A one-time hint for a new owner: gone once dismissed (remembered on this phone) or after the first few orders. */
export function Tip({ id, text }: { id: string; text: OnbKey }) {
  const orders = usePlan().data?.usage.orders
  const { t } = useOnbLang()
  const [gone, setGone] = useState(() => wasHidden(id))
  if (gone || orders === undefined || orders >= FIRST_ORDERS) return null

  function hide() {
    try {
      localStorage.setItem(`sellbook.tip.${id}`, '1')
    } catch {
      /* private window: hidden until the page is reloaded */
    }
    setGone(true)
  }

  return (
    <aside className="flex items-start gap-3 rounded-2xl border border-border bg-surface-2 p-3 text-sm">
      <p className="min-w-0 flex-1">{t(text)}</p>
      <button
        type="button"
        onClick={hide}
        className="min-h-11 shrink-0 px-2 font-medium underline underline-offset-4"
      >
        {t('tip.hide')}
      </button>
    </aside>
  )
}
