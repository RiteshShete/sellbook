import { useRef, useState } from 'react'
import { prefersReducedMotion } from '../../../lib/motion'
import { useAuth } from '../../auth/useAuth'
import { imageUrl } from '../api/storefrontApi'
import { tp } from '../i18nPages'

/**
 * The big pictures and a row of small ones (Figma 869:383). Up to 5 pictures. The big ones are one strip the customer
 * drags or swipes sideways (CSS scroll-snap: native on touch, no script cost); a small picture scrolls the strip to it
 * and the highlighted one follows the swipe.
 */
export function ProductGallery({ paths, name }: { paths: string[]; name: string }) {
  const { client } = useAuth()
  const track = useRef<HTMLDivElement>(null)
  const [i, setI] = useState(0)
  if (paths.length === 0)
    return <div className="aspect-square w-full rounded-2xl bg-surface-2" aria-hidden />
  const at = Math.min(i, paths.length - 1)
  const onScroll = () => {
    const el = track.current
    if (el && el.clientWidth > 0) setI(Math.round(el.scrollLeft / el.clientWidth))
  }
  const go = (n: number) => {
    const el = track.current
    el?.scrollTo({ left: n * el.clientWidth, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
    setI(n)
  }
  return (
    <div
      className="flex flex-col gap-4"
      role="group"
      aria-roledescription="carousel"
      aria-label={name}
    >
      <div
        ref={track}
        tabIndex={0}
        onScroll={onScroll}
        className="flex snap-x snap-mandatory overflow-x-auto rounded-2xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {paths.map((p, n) => (
          <img
            key={p}
            src={imageUrl(client, p)}
            alt={tp('product.pictureOf', { n: n + 1, total: paths.length })}
            width={1000}
            height={1000}
            loading={n === 0 ? undefined : 'lazy'}
            draggable={false}
            className="aspect-square w-full shrink-0 snap-center bg-surface-2 object-cover"
          />
        ))}
      </div>
      {paths.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {paths.map((p, n) => (
            <button
              key={p}
              type="button"
              aria-label={tp('product.pictureOf', { n: n + 1, total: paths.length })}
              aria-pressed={n === at}
              onClick={() => go(n)}
              className={`h-14 w-14 shrink-0 overflow-hidden rounded-[3.4px] bg-surface-2 ${n === at ? 'ring-2 ring-teal ring-offset-1 ring-offset-surface' : ''}`}
            >
              <img
                src={imageUrl(client, p, true)}
                alt=""
                loading="lazy"
                width={112}
                height={112}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
