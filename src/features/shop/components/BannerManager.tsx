import { ImagePlus } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button, ConfirmDialog, ErrorState, Select } from '../../../components/ui'
import { useAuth } from '../../auth/useAuth'
import { useProducts } from '../../catalog/hooks/useCatalog'
import { MAX_BANNERS } from '../api/bannersApi'
import { catalogImageUrl } from '../api/shopApi'
import { useBannerActions, useBanners } from '../hooks/useBanners'

/** Online shop > Banners: up to five pictures that roll across the top of the customer shop; each can open one product. */
export function BannerManager() {
  const { client } = useAuth()
  const banners = useBanners()
  const products = useProducts()
  const actions = useBannerActions()
  const input = useRef<HTMLInputElement>(null)
  const [newProduct, setNewProduct] = useState('')
  const [removing, setRemoving] = useState<string | null>(null)

  const options = [
    { value: '', label: 'No link' },
    ...(products.data ?? []).filter((p) => p.is_active).map((p) => ({ value: p.id, label: p.name })),
  ]
  const list = banners.data ?? []
  const full = list.length >= MAX_BANNERS

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4" aria-label="Banners">
      <h2 className="font-display text-xl">Banners</h2>
      <p className="text-sm text-muted">
        Pictures that roll across the top of your shop. Pick a product and customers who tap the banner go straight to it.
        A wide picture (about 2.5 times wider than tall) looks best. {list.length} of {MAX_BANNERS} used.
      </p>
      {banners.isError ? (
        <ErrorState error={banners.error} onRetry={() => void banners.refetch()} />
      ) : (
        <ul className="flex flex-col gap-3">
          {list.map((b, i) => (
            <li key={b.id} className="flex flex-col gap-2 rounded-xl border border-border p-3">
              <img
                src={catalogImageUrl(client, b.image_path)}
                alt={`Banner ${i + 1}`}
                className="aspect-[5/2] w-full rounded-lg bg-surface-2 object-cover"
              />
              <Select
                label="Opens this product"
                value={b.product_id ?? ''}
                options={options}
                disabled={actions.relink.isPending}
                onChange={(e) => actions.relink.mutate({ id: b.id, productId: e.target.value || null })}
              />
              <Button variant="ghost" className="self-start text-danger" onClick={() => setRemoving(b.id)}>
                Remove banner
              </Button>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) actions.add.mutate({ file, productId: newProduct || null })
        }}
      />
      <Select label="New banner opens" value={newProduct} options={options} onChange={(e) => setNewProduct(e.target.value)} />
      <Button variant="secondary" block disabled={full || actions.add.isPending} onClick={() => input.current?.click()}>
        <ImagePlus className="h-5 w-5" aria-hidden /> {actions.add.isPending ? 'Uploading…' : full ? 'Remove one to add another' : 'Add banner'}
      </Button>
      <ConfirmDialog
        open={removing !== null}
        title="Remove this banner?"
        message="Customers will stop seeing it. The picture is deleted."
        confirmLabel="Remove"
        busy={actions.remove.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() => removing && actions.remove.mutate(removing, { onSettled: () => setRemoving(null) })}
      />
    </section>
  )
}
