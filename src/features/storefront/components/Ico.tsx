export type IcoName =
  | 'back'
  | 'caret-down'
  | 'chat'
  | 'check'
  | 'copy'
  | 'crosshair'
  | 'handbag'
  | 'minus'
  | 'plus'
  | 'qr'
  | 'radio-off'
  | 'radio-on'
  | 'search'
  | 'share'
  | 'storefront'
  | 'trash'
  | 'truck'
  | 'user'

const base = `${import.meta.env.BASE_URL}store/icons/`

/**
 * The Figma icons (public/store/icons, drawn exactly as designed) painted with the current text colour, so a shop's own
 * theme (including a dark one) recolours them. A mask costs no JavaScript: only the file name is in the bundle.
 */
export function Ico({
  name,
  size = 24,
  className = '',
}: {
  name: IcoName
  size?: number
  className?: string
}) {
  const url = `url(${base}${name}.svg)`
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 bg-current ${className}`}
      style={{
        width: size,
        height: size,
        maskImage: url,
        WebkitMaskImage: url,
        maskSize: 'contain',
        WebkitMaskSize: 'contain',
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        maskPosition: 'center',
        WebkitMaskPosition: 'center',
      }}
    />
  )
}
