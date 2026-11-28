import { useEffect } from 'react'
import { fontsHref, type FontId } from './shopTheme'

/**
 * Loads the Google fonts a look uses (one stylesheet; nothing when it uses only the two fonts already in the app) and
 * removes it again on the way out. Used by the shop's public pages and by the owner's preview.
 */
export function useShopFonts(fonts: { primary: FontId; secondary: FontId } | undefined) {
  const primary = fonts?.primary
  const secondary = fonts?.secondary
  useEffect(() => {
    const href = primary && secondary ? fontsHref({ primary, secondary }) : null
    if (!href) return
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = href
    link.referrerPolicy = 'no-referrer'
    document.head.appendChild(link)
    return () => link.remove()
  }, [primary, secondary])
}
