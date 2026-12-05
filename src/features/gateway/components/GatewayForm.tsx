import { useState } from 'react'
import { Button, Input, Select } from '../../../components/ui'
import { toast } from '../../../components/ui'
import { buildPhonePeSecret, type PhonePeInput } from '../phonepeForm'

interface Props {
  busy: boolean
  webhook: string
  onSave: (a: { provider: string; mode: 'test' | 'live'; merchantRef: string; secret: string }) => void
  onCancel?: () => void
}

const EMPTY: PhonePeInput = { clientId: '', clientSecret: '', clientVersion: '1', webhookUser: '', webhookPass: '' }

/** Connect (or re-enter the keys of) a PhonePe Business gateway. The keys are sent once and never shown again. */
export function GatewayForm({ busy, webhook, onSave, onCancel }: Props) {
  const [v, setV] = useState<PhonePeInput>(EMPTY)
  const [mode, setMode] = useState<'test' | 'live'>('test')
  const [errors, setErrors] = useState<Partial<Record<keyof PhonePeInput, string>>>({})
  const set = (k: keyof PhonePeInput) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }))

  const submit = () => {
    const r = buildPhonePeSecret(v)
    if (!r.ok) return setErrors(r.errors)
    setErrors({})
    onSave({ provider: 'phonepe', mode, merchantRef: r.merchantRef, secret: r.secret })
  }
  const copy = () =>
    void navigator.clipboard.writeText(webhook).then(
      () => toast.success('Address copied'),
      () => toast.error('Could not copy. Select the address and copy it by hand.'),
    )

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
    >
      <Select
        label="Keys"
        value={mode}
        onChange={(e) => setMode(e.target.value === 'live' ? 'live' : 'test')}
        options={[
          { value: 'test', label: 'Test keys (no real money)' },
          { value: 'live', label: 'Live keys' },
        ]}
      />
      <Input label="Client ID" value={v.clientId} onChange={set('clientId')} error={errors.clientId} autoComplete="off" />
      <Input label="Client secret" type="password" value={v.clientSecret} onChange={set('clientSecret')} error={errors.clientSecret} autoComplete="off" />
      <Input label="Client version" inputMode="numeric" value={v.clientVersion} onChange={set('clientVersion')} error={errors.clientVersion} />
      <p className="text-sm text-muted">
        In the PhonePe Business dashboard, open webhook settings, paste the address below, and choose a username and password. Type the
        same username and password here.
      </p>
      <div className="flex items-center gap-2 rounded-xl border border-border-strong px-3 py-2">
        <code className="min-w-0 flex-1 break-all text-sm">{webhook}</code>
        <Button type="button" variant="secondary" onClick={copy}>
          Copy
        </Button>
      </div>
      <Input label="Webhook username" value={v.webhookUser} onChange={set('webhookUser')} error={errors.webhookUser} autoComplete="off" />
      <Input label="Webhook password" type="password" value={v.webhookPass} onChange={set('webhookPass')} error={errors.webhookPass} autoComplete="off" />
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>
          Save keys
        </Button>
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  )
}
