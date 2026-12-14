import { useState, type FormEvent } from 'react'
import {
  Button,
  ErrorState,
  Input,
  Select,
  Skeleton,
  Switch,
  Textarea,
} from '../../../components/ui'
import { useOnlineDetails, useSaveOnlineDetails, useShop } from '../../shop/hooks/useShop'
import {
  NUTRITION_FIELDS,
  hasFoodDetails,
  parseAllergens,
  parseDetailRows,
  parseLeadDays,
  parseNutrition,
  type NutritionKey,
  type OnlineDetails,
  type Shop,
} from '../../shop/schemas'
import { DetailsFields } from './DetailsFields'
import { ProductPhotos } from './ProductPhotos'

function OnlineForm({
  productId,
  d,
  startAsFood,
  sells,
}: {
  productId: string
  d: OnlineDetails
  startAsFood: boolean
  sells: Shop['sells']
}) {
  const [food, setFood] = useState(startAsFood || sells === 'food' || hasFoodDetails(d))
  const [description, setDescription] = useState(d.description ?? '')
  const [ingredients, setIngredients] = useState(d.ingredients ?? '')
  const [allergens, setAllergens] = useState(d.allergens.join(', '))
  const [veg, setVeg] = useState(d.veg_type ?? '')
  const [shelf, setShelf] = useState(d.shelf_life ?? '')
  const [available, setAvailable] = useState(d.is_available)
  const [rows, setRows] = useState(d.details)
  const [leadDays, setLeadDays] = useState(d.lead_time_days === null ? '' : String(d.lead_time_days))
  const [detailsError, setDetailsError] = useState<string | undefined>()
  const [nutrition, setNutrition] = useState<Partial<Record<NutritionKey, string>>>(() =>
    Object.fromEntries(Object.entries(d.nutrition ?? {}).map(([k, v]) => [k, String(v)])),
  )
  const [nutritionError, setNutritionError] = useState<string | undefined>()
  const save = useSaveOnlineDetails(productId, 'Online details saved')

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    const n = food ? parseNutrition(nutrition) : { ok: true as const, value: null }
    if (!n.ok) return setNutritionError(n.error)
    setNutritionError(undefined)
    const dr = parseDetailRows(rows)
    const ld = parseLeadDays(leadDays)
    if (!dr.ok || !ld.ok) return setDetailsError(!dr.ok ? dr.error : !ld.ok ? ld.error : undefined)
    setDetailsError(undefined)
    // Switching "food item" off clears the food-only details, so a non-food product never carries them.
    save.mutate({
      description: description.trim() || null,
      ingredients: food ? ingredients.trim() || null : null,
      allergens: food ? parseAllergens(allergens) : [],
      veg_type: food && veg !== '' ? (veg as OnlineDetails['veg_type']) : null,
      shelf_life: food ? shelf.trim() || null : null,
      is_available: available,
      nutrition: n.value,
      details: dr.value,
      lead_time_days: ld.value,
    })
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
      <Textarea
        label="Description"
        value={description}
        maxLength={2000}
        onChange={(e) => setDescription(e.target.value)}
      />
      <DetailsFields rows={rows} onRows={setRows} leadDays={leadDays} onLeadDays={setLeadDays} error={detailsError} />
      {/* A non-food shop never sees the switch, unless this product already has food details to clear. */}
      {(sells !== 'other' || hasFoodDetails(d)) && (
        <Switch label="This is a food item" checked={food} onChange={setFood} />
      )}
      {food && (
        <>
          <Textarea
            label="Ingredients"
            value={ingredients}
            maxLength={1000}
            onChange={(e) => setIngredients(e.target.value)}
          />
          <Input
            label="Allergens (separate with commas)"
            value={allergens}
            onChange={(e) => setAllergens(e.target.value)}
          />
          <Select
            label="Veg mark"
            value={veg}
            options={[
              { value: '', label: 'Not shown' },
              { value: 'veg', label: 'Vegetarian' },
              { value: 'non_veg', label: 'Non-vegetarian' },
              { value: 'egg', label: 'Contains egg' },
            ]}
            onChange={(e) => setVeg(e.target.value)}
          />
          <Input
            label="Shelf life (e.g. 15 days)"
            value={shelf}
            maxLength={100}
            onChange={(e) => setShelf(e.target.value)}
          />
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-medium">Nutrition per 100 g (optional)</legend>
            <div className="grid grid-cols-2 gap-3">
              {NUTRITION_FIELDS.map(({ key, label }) => (
                <Input
                  key={key}
                  label={label}
                  inputMode="decimal"
                  value={nutrition[key] ?? ''}
                  onChange={(e) => setNutrition({ ...nutrition, [key]: e.target.value })}
                />
              ))}
            </div>
            {nutritionError && (
              <p role="alert" className="text-sm text-danger">
                {nutritionError}
              </p>
            )}
          </fieldset>
        </>
      )}
      <Switch
        label="Sold out for now"
        tone="danger"
        checked={!available}
        onChange={(soldOut) => setAvailable(!soldOut)}
      />
      <Button type="submit" block disabled={save.isPending}>
        {save.isPending ? 'Saving…' : 'Save online details'}
      </Button>
    </form>
  )
}

/** What customers see of this product besides its name and prices: pictures and details. Existing products only. */
export function ProductOnlineCard({
  productId,
  startAsFood = false,
}: {
  productId: string
  startAsFood?: boolean
}) {
  const details = useOnlineDetails(productId)
  const shop = useShop()
  return (
    <section
      className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-4"
      aria-label="Online shop details"
    >
      <h2 className="font-display text-xl">In your online shop</h2>
      {details.isPending || shop.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : details.isError ? (
        <ErrorState error={details.error} onRetry={() => void details.refetch()} />
      ) : (
        <>
          <ProductPhotos productId={productId} paths={details.data.image_paths} />
          <OnlineForm
            key={details.dataUpdatedAt}
            productId={productId}
            d={details.data}
            startAsFood={startAsFood}
            sells={shop.data?.sells ?? 'both'}
          />
        </>
      )}
    </section>
  )
}
