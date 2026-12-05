import { Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Page } from '../../../app/Page'
import { Button, ConfirmDialog, Input, Select, Switch, toast } from '../../../components/ui'
import {
  useCategories,
  useSaveProduct,
  useTrashProduct,
  useTrashVariant,
} from '../hooks/useCatalog'
import { useProductDraft } from '../hooks/useProductDraft'
import { draftFromProduct, validateProductDraft, type Product, type VariantDraft } from '../schemas'
import { useShop } from '../../shop/hooks/useShop'
import { ProductOnlineCard } from './ProductOnlineCard'
import { VariantFields } from './VariantFields'

type Pending = { kind: 'product' } | { kind: 'variant'; variant: VariantDraft } | null

export function ProductForm({ product }: { product?: Product }) {
  const navigate = useNavigate()
  const startAsFood = (useLocation().state as { food?: boolean } | null)?.food === true
  const sells = useShop().data?.sells ?? 'both'
  const [chosenFood, setIsFood] = useState<boolean | null>(null) // null = follow what the shop sells
  const isFood = chosenFood ?? sells === 'food'
  const form = useProductDraft(product ? draftFromProduct(product) : undefined)
  const categories = useCategories().data?.categories ?? []
  const save = useSaveProduct()
  const trashProduct = useTrashProduct()
  const trashVariant = useTrashVariant()
  const [confirm, setConfirm] = useState<Pending>(null)

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    const result = validateProductDraft(form.draft, product?.id)
    form.setErrors(result.ok ? { byVariant: {} } : result.errors)
    if (!result.ok) return
    save.mutate(result.payload, {
      onSuccess: (id) => {
        // A new product opens its own page, so pictures and online details can be added straight away.
        toast.success(
          product ? 'Product saved' : 'Product added. Add pictures and online details below.',
        )
        void navigate(
          product ? '/catalog' : `/catalog/${id}`,
          product ? undefined : { state: { food: isFood } },
        )
      },
    })
  }

  function removeVariant(v: VariantDraft) {
    // Unsaved rows just disappear; saved ones go to Trash after a confirm.
    if (v.id) setConfirm({ kind: 'variant', variant: v })
    else form.removeVariant(v.key)
  }

  function onConfirm() {
    if (confirm?.kind === 'product' && product) {
      trashProduct.mutate(product.id, {
        onSuccess: () => {
          toast.success(`${product.name} moved to Trash`)
          void navigate('/catalog', { replace: true })
        },
      })
    } else if (confirm?.kind === 'variant' && confirm.variant.id) {
      const { key, id, name } = confirm.variant
      trashVariant.mutate(id, {
        onSuccess: () => {
          form.removeVariant(key)
          setConfirm(null)
          toast.success(`${name} moved to Trash`)
        },
      })
    }
  }

  return (
    <Page title={product ? 'Edit product' : 'New product'} back="/catalog">
      {/* The form is "display: contents" so the online-shop card (its own form) can sit between the name and the variants. */}
      <div className="flex flex-col gap-4">
        <form onSubmit={onSubmit} noValidate className="contents">
          <div className="order-1 flex flex-col gap-4">
            <div className="flex items-start gap-4">
              <div className="min-w-0 flex-1">
                <Input
                  label="Product name"
                  value={form.draft.name}
                  onChange={(e) => form.setName(e.target.value)}
                  error={form.errors.name}
                />
              </div>
              <div className="flex flex-col gap-1">
                <span aria-hidden="true" className="text-sm font-medium text-muted">
                  Active
                </span>
                <Switch
                  label={form.draft.is_active ? 'Active' : 'Inactive (hidden when taking orders)'}
                  hideLabel
                  checked={form.draft.is_active}
                  onChange={form.setActive}
                />
              </div>
            </div>
            {categories.length > 0 && (
              <Select
                label="Category"
                value={form.draft.category_id ?? ''}
                options={[
                  { value: '', label: 'Uncategorised' },
                  ...categories.map((c) => ({ value: c.id, label: c.name })),
                ]}
                onChange={(e) => form.setCategory(e.target.value || null)}
              />
            )}
            {!product && sells !== 'other' && (
              <Switch label="This is a food item" checked={isFood} onChange={setIsFood} />
            )}
          </div>
          <div className="order-3 flex flex-col gap-4">
            <h2 className="mt-2 font-semibold">Variants</h2>
            {form.errors.variants && <p className="text-sm text-danger">{form.errors.variants}</p>}
            {form.draft.variants.map((v, i, all) => (
              <VariantFields
                key={v.key}
                variant={v}
                isFirst={i === 0}
                isLast={i === all.length - 1}
                onDuplicate={() => form.duplicateVariant(v.key)}
                onMove={(by) => form.moveVariant(v.key, by)}
                errors={form.errors.byVariant[v.key]}
                onChange={(patch) => form.updateVariant(v.key, patch)}
                onRemove={() => removeVariant(v)}
              />
            ))}
            <Button variant="secondary" onClick={form.addVariant}>
              <Plus className="h-5 w-5" /> Add variant
            </Button>

            <Button type="submit" block disabled={save.isPending} className="mt-2">
              {save.isPending ? 'Saving…' : 'Save'}
            </Button>
            {product && (
              <Button
                variant="ghost"
                className="text-danger"
                onClick={() => setConfirm({ kind: 'product' })}
              >
                Move product to Trash
              </Button>
            )}
          </div>
        </form>
        {product && (
          <div className="order-2">
            <ProductOnlineCard productId={product.id} startAsFood={startAsFood} />
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirm !== null}
        title={confirm?.kind === 'variant' ? 'Remove variant?' : 'Move to Trash?'}
        message={
          confirm?.kind === 'variant'
            ? `"${confirm.variant.name}" goes to Trash now. Old orders keep their copy.`
            : 'The product and its variants go to Trash. You can restore them. Old orders are not changed.'
        }
        confirmLabel="Move to Trash"
        destructive
        busy={trashProduct.isPending || trashVariant.isPending}
        onConfirm={onConfirm}
        onCancel={() => setConfirm(null)}
      />
    </Page>
  )
}
