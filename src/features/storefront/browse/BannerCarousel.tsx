import { useQuery } from '@tanstack/react-query'
import { Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { z } from 'zod'
import { prefersReducedMotion } from '../../../lib/motion'
import { queryKeys } from '../../../lib/queryKeys'
import { useAuth } from '../../auth/useAuth'
import { storefrontPath } from '../paths'

const BannersSchema = z.array(
  z.strictObject({ id: z.guid(), image_path: z.string(), product_id: z.guid().nullable(), product_name: z.string().nullable() }),
)

const ROLL_MS = 4000

/**
 * The shop's banners (the owner adds up to five, each may open a product). Loaded as its own chunk so the first screen does not
 * pay for it. While it loads, or if it fails or the shop has none, nothing is drawn: it is an extra, never a blocker.
 * Rolls by itself every 4 s unless the visitor prefers reduced motion; any touch, hover or focus pauses it, and a pause button is always there.
 */
export default function BannerCarousel({ slug }: { slug: string }) {
  const { client } = useAuth()
  const q = useQuery({
    queryKey: queryKeys.store.banners(slug),
    queryFn: async () => {
      const { data, error } = await client.rpc('storefront_banners', { p_slug: slug })
      if (error) throw error
      return BannersSchema.parse(data)
    },
    staleTime: 5 * 60_000,
  })
  const list = q.data ?? []
  const track = useRef<HTMLDivElement>(null)
  const at = useRef(0)
  const [index, setIndex] = useState(0)
  const [hold, setHold] = useState(false) // a touch, hover or focus is on it
  const [stopped, setStopped] = useState(() => prefersReducedMotion())

  function go(i: number) {
    const el = track.current
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }
  useEffect(() => {
    if (list.length < 2 || hold || stopped) return
    const id = setInterval(() => go((at.current + 1) % list.length), ROLL_MS)
    return () => clearInterval(id)
  }, [list.length, hold, stopped])

  if (list.length === 0) return null
  return (
    <section
      aria-roledescription="carousel"
      aria-label="Highlights"
      className="flex flex-col gap-1"
      onPointerEnter={() => setHold(true)}
      onPointerLeave={() => setHold(false)}
      onTouchStart={() => setHold(true)}
      onTouchEnd={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={() => setHold(false)}
    >
      <div
        ref={track}
        onScroll={(e) => {
          const i = Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth)
          at.current = i
          setIndex(i)
        }}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {list.map((b, i) => {
          const picture = (
            <img
              src={client.storage.from('catalog').getPublicUrl(b.image_path).data.publicUrl}
              alt={b.product_name ? `Offer: ${b.product_name}` : `Banner ${i + 1} of ${list.length}`}
              width={1200}
              height={480}
              loading={i === 0 ? 'eager' : 'lazy'}
              className="aspect-[5/2] w-full rounded-2xl bg-surface-2 object-cover"
            />
          )
          return (
            <div key={b.id} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${list.length}`} className="w-full shrink-0 snap-center px-4">
              {b.product_id ? <Link to={`${storefrontPath(slug)}/${b.product_id}`}>{picture}</Link> : picture}
            </div>
          )
        })}
      </div>
      {list.length > 1 && (
        <div className="flex items-center justify-center gap-1">
          <button
            type="button"
            aria-label={stopped ? 'Start rolling the banners' : 'Pause the banners'}
            onClick={() => setStopped(!stopped)}
            className="grid h-11 w-11 place-items-center rounded-full text-muted"
          >
            {stopped ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
          </button>
          {list.map((b, i) => (
            <button
              key={b.id}
              type="button"
              aria-label={`Show banner ${i + 1}`}
              aria-current={i === index ? 'true' : undefined}
              onClick={() => go(i)}
              className="grid h-11 w-6 place-items-center"
            >
              <span className={`h-2 rounded-full transition-all ${i === index ? 'w-5 bg-teal' : 'w-2 bg-border-strong'}`} />
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
