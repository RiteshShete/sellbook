import { useState } from 'react'
import { Badge, Button, ConfirmDialog, ErrorState, Skeleton, Switch } from '../../../components/ui'
import { useCanWrite } from '../../plan/hooks/usePlan'
import { useGateway, useGatewayActions } from '../hooks/useGateway'
import { gatewayState, type Gateway } from '../schemas'
import { GatewayForm } from './GatewayForm'
import { webhookUrl } from '../phonepeForm'

const STATE_TEXT = {
  untested: { kind: 'notPaid', label: 'Not tested yet' },
  ready: { kind: 'info', label: 'Tested, off' },
  on: { kind: 'paid', label: 'On' },
  off: { kind: 'neutral', label: 'Off' },
} as const

/** Shop > Online shop: connect the shop's OWN payment-gateway account so paid orders are confirmed automatically. */
export function OnlinePaymentsCard() {
  const gateway = useGateway()
  const canWrite = useCanWrite()
  if (gateway.isPending) return <Skeleton className="h-40 w-full" />
  if (gateway.isError) return <ErrorState error={gateway.error} onRetry={() => void gateway.refetch()} />
  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4" aria-labelledby="online-pay-h">
      <h2 id="online-pay-h" className="font-display text-lg">
        Online payments
      </h2>
      <p className="text-sm text-muted">
        Have a PhonePe Business payment-gateway account? Connect it and paid orders are confirmed automatically. The money goes
        straight to your account. Without it, customers pay as they do now and you confirm by hand.
      </p>
      <Body g={gateway.data} canWrite={canWrite} />
    </section>
  )
}

function Body({ g, canWrite }: { g: Gateway; canWrite: boolean }) {
  const { connect, enable, disconnect, test } = useGatewayActions()
  const [editing, setEditing] = useState(false)
  const [confirmOff, setConfirmOff] = useState(false)
  const busy = connect.isPending || enable.isPending || disconnect.isPending || test.isPending || !canWrite

  if (g === null || editing) {
    return (
      <GatewayForm
        busy={busy}
        onCancel={g === null ? undefined : () => setEditing(false)}
        onSave={(a) => connect.mutate(a, { onSuccess: () => setEditing(false) })}
        webhook={webhookUrl(String(import.meta.env.VITE_SUPABASE_URL), 'phonepe')}
      />
    )
  }
  const state = gatewayState(g)
  const badge = STATE_TEXT[state]
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">PhonePe Business</span>
        <Badge kind={badge.kind}>{badge.label}</Badge>
        {g.mode === 'test' && <Badge kind="info">Test keys</Badge>}
      </div>
      <p className="text-sm text-muted">Client ID {g.merchant_ref}. The secret is saved safely and never shown again.</p>
      {g.mode === 'test' && (
        <p className="text-sm text-muted">
          Test keys move no real money. A shop with test keys cannot be published: switch to your live keys first.
        </p>
      )}
      <Button variant="secondary" block disabled={busy} onClick={() => test.mutate()}>
        {test.isPending ? 'Testing...' : 'Test connection'}
      </Button>
      <Switch
        label="Confirm online payments automatically"
        checked={g.enabled}
        disabled={busy || (!g.enabled && g.tested_at === null)}
        onChange={(on) => enable.mutate(on)}
      />
      {g.tested_at === null && <p className="text-sm text-muted">Press Test connection first. The switch unlocks when PhonePe accepts your keys.</p>}
      <div className="flex gap-2">
        <Button variant="secondary" disabled={busy} onClick={() => setEditing(true)}>
          Change keys
        </Button>
        <Button variant="secondary" disabled={busy} onClick={() => setConfirmOff(true)}>
          Disconnect
        </Button>
      </div>
      <ConfirmDialog
        open={confirmOff}
        title="Disconnect PhonePe?"
        message="Customers go back to paying the usual way (UPI QR or cash). Orders already paid stay paid."
        confirmLabel="Disconnect"
        destructive
        busy={disconnect.isPending}
        onCancel={() => setConfirmOff(false)}
        onConfirm={() => {
          setConfirmOff(false)
          disconnect.mutate()
        }}
      />
    </div>
  )
}
