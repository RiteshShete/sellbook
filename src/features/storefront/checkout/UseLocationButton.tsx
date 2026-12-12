import { useRef, useState } from 'react'
import { reverseGeocode, type AddressSuggestion } from '../../../lib/reverseGeocode'
import { Ico } from '../components/Ico'
import { tp } from '../i18nPages'

const COOLDOWN_MS = 3000

const position = () =>
  new Promise<GeolocationPosition>((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      timeout: 10000,
      maximumAge: 60000,
    }),
  )

/**
 * "Use my current location": one tap = one lookup (a second tap while it runs, or within 3 s, is ignored so the
 * free public server is not hammered). It only suggests area, city and pincode; the customer checks and edits them,
 * and any failure just leaves the form as it was. Nothing is sent to us or stored.
 */
export function UseLocationButton({ onFill }: { onFill: (s: AddressSuggestion) => void }) {
  const [state, setState] = useState<'idle' | 'busy' | 'filled' | 'failed'>('idle')
  const last = useRef(0)
  if (!('geolocation' in navigator)) return null

  const tap = async () => {
    if (state === 'busy' || Date.now() - last.current < COOLDOWN_MS) return
    last.current = Date.now()
    setState('busy')
    try {
      const { coords } = await position()
      const found = await reverseGeocode(coords.latitude, coords.longitude)
      if (found) onFill(found)
      setState(found ? 'filled' : 'failed')
    } catch {
      setState('failed') // permission refused or no signal: the customer types the address
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        disabled={state === 'busy'}
        onClick={tap}
        className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-teal px-4 text-sm font-medium disabled:opacity-60"
      >
        <Ico name="crosshair" size={22} />
        {state === 'busy' ? tp('checkout.locating') : tp('checkout.useLocation')}
      </button>
      {state === 'filled' && (
        <p role="status" className="text-sm text-muted">
          {tp('checkout.locationFilled')}
        </p>
      )}
      {state === 'failed' && (
        <p role="status" className="text-sm text-muted">
          {tp('checkout.locationFailed')}
        </p>
      )}
    </div>
  )
}
