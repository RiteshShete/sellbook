import { useMutation } from '@tanstack/react-query'
import { ImagePlus } from 'lucide-react'
import { useRef } from 'react'
import { Button, toast } from '../../../components/ui'
import { useAuth } from '../../auth/useAuth'
import { catalogImageUrl, removeCatalogImages, uploadCatalogImage } from '../api/shopApi'
import { useUpdateShop } from '../hooks/useShop'

/** The shop logo (400 px, shown on the shop page). Stored in the public catalog bucket under the shop's own folder. */
export function ShopLogo({ path }: { path: string | null }) {
  const { client, session } = useAuth()
  const input = useRef<HTMLInputElement>(null)
  const update = useUpdateShop()
  const ownerId = session?.user.id ?? ''

  const change = useMutation({
    mutationFn: async (file: File) => {
      const next = await uploadCatalogImage(client, ownerId, 'logo', file, 'logo')
      await update.mutateAsync({ logo_path: next })
      // The new logo is saved; a failed clean-up only leaves the old file behind, so tell the owner instead of failing.
      if (path)
        await removeCatalogImages(client, [path], false).catch(() =>
          toast.info('Logo saved. The old picture could not be removed.'),
        )
    },
    onSuccess: () => toast.success('Logo saved'),
  })
  const remove = useMutation({
    mutationFn: async () => {
      await update.mutateAsync({ logo_path: null })
      if (path) await removeCatalogImages(client, [path], false)
    },
  })

  return (
    <div className="flex flex-col items-center gap-2">
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) change.mutate(file)
        }}
      />
      <button
        type="button"
        aria-label={path ? 'Change logo' : 'Add logo'}
        disabled={change.isPending}
        onClick={() => input.current?.click()}
        className="grid h-40 w-40 place-items-center overflow-hidden rounded-2xl border border-dashed border-border-strong bg-surface text-muted active:bg-surface-2"
      >
        {path ? (
          <img
            src={catalogImageUrl(client, path)}
            alt="Shop logo"
            className="h-full w-full object-cover"
          />
        ) : change.isPending ? (
          <span className="text-sm">Uploading…</span>
        ) : (
          <ImagePlus className="h-8 w-8" aria-hidden="true" />
        )}
      </button>
      {path && (
        <Button
          variant="ghost"
          className="text-danger"
          disabled={remove.isPending}
          onClick={() => remove.mutate()}
        >
          Remove logo
        </Button>
      )}
    </div>
  )
}
