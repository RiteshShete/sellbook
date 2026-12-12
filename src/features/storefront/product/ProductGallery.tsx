import { useState } from 'react'
import { useAuth } from '../../auth/useAuth'
import { imageUrl } from '../api/storefrontApi'
import { tp } from '../i18nPages'

/** The big picture and a row of small ones to pick from (Figma 869:383). Up to 5 pictures; each small one is a button. */
export function ProductGallery({ paths, name }: { paths: string[]; name: string }) {
  const { client } = useAuth()
  const [i, setI] = useState(0)
  if (paths.length === 0)
    return <div className="aspect-square w-full rounded-2xl bg-surface-2" aria-hidden />
  const at = Math.min(i, paths.length - 1)
  return (
    <div
      className="flex flex-col gap-4"
      role="group"
      aria-roledescription="carousel"
      aria-label={name}
    >
      <img
        src={imageUrl(client, paths[at] ?? '')}
        alt={tp('product.pictureOf', { n: at + 1, total: paths.length })}
        width={1000}
        height={1000}
        className="aspect-square w-full rounded-2xl bg-surface-2 object-cover"
      />
      {paths.length > 1 && (
        <div className="flex gap-2 overflow-x-auto">
          {paths.map((p, n) => (
            <button
              key={p}
              type="button"
              aria-label={tp('product.pictureOf', { n: n + 1, total: paths.length })}
              aria-pressed={n === at}
              onClick={() => setI(n)}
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
