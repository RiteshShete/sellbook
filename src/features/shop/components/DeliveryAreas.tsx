import { useState, type FormEvent } from 'react'
import { Button, ErrorState, Input, Skeleton, Switch } from '../../../components/ui'
import { paiseToDecimalString } from '../../../lib/money'
import { checkAreas, type AreaDraft, type District } from '../deliveryAreas'
import { useDeliveryAreas, useDistricts, useSaveDeliveryAreas } from '../hooks/useShop'
import type { DeliveryAreaRow, Shop } from '../schemas'
import { DistrictPicker } from './DistrictPicker'

const money = (p: number | null) => (p === null ? '' : paiseToDecimalString(p))

function Editor({ shop, rows, districts }: { shop: Shop; rows: DeliveryAreaRow[]; districts: District[] }) {
  const [drafts, setDrafts] = useState<AreaDraft[]>(() =>
    rows
      .map((r) => ({ districtId: r.district_id, name: r.pin_districts.name, state: r.pin_districts.state, fee: money(r.fee), freeAbove: money(r.free_above) }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  )
  const [elsewhere, setElsewhere] = useState(shop.deliver_elsewhere)
  const [problems, setProblems] = useState<ReturnType<typeof checkAreas> | null>(null)
  const save = useSaveDeliveryAreas()

  const edit = (id: number, patch: Partial<AreaDraft>) => {
    setDrafts((list) => list.map((d) => (d.districtId === id ? { ...d, ...patch } : d)))
    setProblems(null)
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    const check = checkAreas(drafts, elsewhere)
    setProblems(check)
    if (check.list !== null || Object.keys(check.rows).length > 0) return
    save.mutate({ deliverElsewhere: elsewhere, areas: check.payload })
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4">
      <h2 className="font-display text-xl">Delivery charge by area</h2>
      <p className="text-sm text-muted">
        Pick the districts you deliver to and set a charge for each. A customer&apos;s pincode is matched to its district
        automatically.
      </p>
      <DistrictPicker
        districts={districts}
        taken={new Set(drafts.map((d) => d.districtId))}
        onPick={(d) => {
          setDrafts((list) => [...list, { districtId: d.id, name: d.name, state: d.state, fee: money(shop.delivery_fee), freeAbove: '' }])
          setProblems(null)
        }}
      />
      {drafts.map((d) => (
        <fieldset key={d.districtId} className="flex flex-col gap-2 rounded-xl border border-border p-3">
          <legend className="px-1 font-medium">
            {d.name} <span className="text-sm font-normal text-muted">{d.state}</span>
          </legend>
          <div className="grid grid-cols-2 gap-2">
            <Input label="Charge (₹)" inputMode="decimal" value={d.fee} onChange={(e) => edit(d.districtId, { fee: e.target.value })} />
            <Input label="Free from (₹)" inputMode="decimal" value={d.freeAbove} onChange={(e) => edit(d.districtId, { freeAbove: e.target.value })} />
          </div>
          {problems?.rows[d.districtId] && <p className="text-sm text-danger">{problems.rows[d.districtId]}</p>}
          <Button
            type="button"
            variant="ghost"
            className="self-start text-danger"
            onClick={() => {
              setDrafts((list) => list.filter((x) => x.districtId !== d.districtId))
              setProblems(null)
            }}
          >
            Remove {d.name}
          </Button>
        </fieldset>
      ))}
      <Switch
        label="Also deliver to every other area"
        checked={elsewhere}
        onChange={(v) => {
          setElsewhere(v)
          setProblems(null)
        }}
      />
      <p className="text-sm text-muted">
        {elsewhere
          ? 'Other areas pay the delivery charge in the form above.'
          : 'Customers outside these districts can only choose pickup.'}
      </p>
      {problems?.list && <p role="alert" className="text-sm text-danger">{problems.list}</p>}
      <Button type="submit" block disabled={save.isPending}>
        {save.isPending ? 'Saving…' : 'Save areas'}
      </Button>
    </form>
  )
}

/** Shop > Prices & offers: a delivery charge per district. Everything not listed pays the flat charge (or is not delivered). */
export function DeliveryAreas({ shop }: { shop: Shop }) {
  const areas = useDeliveryAreas()
  const districts = useDistricts()
  if (areas.isPending || districts.isPending) return <Skeleton className="h-40 w-full" />
  if (areas.isError || districts.isError) {
    return <ErrorState error={areas.error ?? districts.error} onRetry={() => void Promise.all([areas.refetch(), districts.refetch()])} />
  }
  // keyed on the refresh time: a saved list rebuilds the form from the database
  return <Editor key={areas.dataUpdatedAt} shop={shop} rows={areas.data} districts={districts.data} />
}
