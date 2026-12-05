import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Camera } from 'lucide-react'
import { useRef } from 'react'
import { Button, toast } from '../../../components/ui'
import { thumbPath } from '../../../lib/imageResize'
import { useAuth } from '../../auth/useAuth'
import { catalogImageUrl, removeCatalogImages, uploadCatalogImage } from '../../shop/api/shopApi'
import { useSaveOnlineDetails } from '../../shop/hooks/useShop'
import { movePhoto } from '../photoOrder'

const MAX = 5

/** Up to 5 pictures of a product; the first is the cover. Each change is saved at once. */
export function ProductPhotos({ productId, paths }: { productId: string; paths: string[] }) {
  const { client, session } = useAuth()
  const input = useRef<HTMLInputElement>(null)
  const save = useSaveOnlineDetails(productId)
  const ownerId = session?.user.id ?? ''

  const add = useMutation({
    mutationFn: async (file: File) => {
      const path = await uploadCatalogImage(client, ownerId, `p/${productId}`, file, 'product')
      await save.mutateAsync({ image_paths: [...paths, path] })
    },
    onSuccess: () => toast.success('Picture added'),
  })
  const remove = useMutation({
    mutationFn: async (path: string) => {
      await save.mutateAsync({ image_paths: paths.filter((p) => p !== path) })
      await removeCatalogImages(client, [path], true)
    },
  })

  return (
    <div className="flex flex-col gap-3">
      <h3 className="font-medium">
        Pictures ({paths.length} of {MAX})
      </h3>
      <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1">
        {paths.map((p, i) => (
          <li
            key={p}
            className="flex w-40 shrink-0 snap-start flex-col gap-1 rounded-xl border border-border bg-surface p-2"
          >
            <img
              src={catalogImageUrl(client, thumbPath(p))}
              alt={`Picture ${i + 1}${i === 0 ? ' (cover)' : ''}`}
              loading="lazy"
              className="aspect-[4/3] w-full rounded-lg object-cover"
            />
            {i === 0 ? (
              <p className="text-center text-sm text-muted">Cover</p>
            ) : (
              <button
                type="button"
                className="min-h-8 text-center text-sm font-medium underline underline-offset-4"
                onClick={() => save.mutate({ image_paths: [p, ...paths.filter((x) => x !== p)] })}
              >
                Make cover
              </button>
            )}
            <div className="flex items-center justify-between px-2">
              {i > 0 ? (
                <Button
                  variant="ghost"
                  aria-label={`Move picture ${i + 1} earlier`}
                  disabled={save.isPending}
                  onClick={() => save.mutate({ image_paths: movePhoto(paths, i, -1) })}
                >
                  <ArrowLeft className="h-5 w-5" />
                </Button>
              ) : (
                <span className="h-11 w-11" />
              )}
              {i < paths.length - 1 && (
                <Button
                  variant="ghost"
                  aria-label={`Move picture ${i + 1} later`}
                  disabled={save.isPending}
                  onClick={() => save.mutate({ image_paths: movePhoto(paths, i, 1) })}
                >
                  <ArrowRight className="h-5 w-5" />
                </Button>
              )}
            </div>
            <Button
              variant="secondary"
              disabled={remove.isPending}
              onClick={() => remove.mutate(p)}
            >
              Remove
            </Button>
          </li>
        ))}
      </ul>
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        data-testid="photo-input"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) add.mutate(file)
        }}
      />
      <Button
        variant="secondary"
        disabled={paths.length >= MAX || add.isPending}
        onClick={() => input.current?.click()}
      >
        <Camera className="h-5 w-5" />{' '}
        {add.isPending ? 'Adding…' : paths.length >= MAX ? 'You have 5 pictures' : 'Add a picture'}
      </Button>
    </div>
  )
}
