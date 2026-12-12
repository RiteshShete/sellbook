import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { ErrorState, Skeleton } from '../../../components/ui'
import { useAuth } from '../../auth/useAuth'
import { useMyContext } from '../../auth/myContext'
import { estimateTotals, priceCart } from '../cart/priceCart'
import { useCart } from '../cart/useCart'
import { ShopNotFound } from '../components/ShopNotFound'
import { StepDots } from '../components/StepDots'
import { StorePage } from '../components/StoreBar'
import { fetchCustomerProfile } from '../customerApi'
import { useAddresses, useDeliveryQuote, useStoreCatalog, useStoreShop } from '../hooks/useStore'
import { tp } from '../i18nPages'
import { storefrontPath } from '../paths'
import { utrProblem } from '../track/utr'
import { addressLine, shortPhone } from './addressText'
import { advanceFor } from './advance'
import { usePayDetails } from './payDetails'
import { DetailsStep } from './DetailsStep'
import { PaymentStep } from './PaymentStep'
import {
  dateRange,
  fulfilmentOptions,
  hasErrors,
  paymentOptions,
  validateCheckout,
  type AddressInput,
  type CheckoutErrors,
} from './validate'
import { usePlaceOrder } from './usePlaceOrder'
import { pincodeFor, shopWithQuote } from './quote'

const blank: AddressInput = {
  name: '',
  phone: '',
  line1: '',
  line2: '',
  area: '',
  city: '',
  pincode: '',
  landmark: '',
}

/** /<shop>/checkout: step 2 (how, where, when) then step 3 (the order, the cost, how to pay), and the order is placed once. */
export function CheckoutPage() {
  const { slug = '' } = useParams()
  const { status, client } = useAuth()
  const ctx = useMyContext()
  const shop = useStoreShop(slug)
  const catalog = useStoreCatalog(slug)
  const saved = useAddresses()
  const profile = useQuery({
    queryKey: ['customerProfile'],
    queryFn: () => fetchCustomerProfile(client),
    enabled: status === 'signedIn',
  })
  const { cart } = useCart(slug)
  const place = usePlaceOrder(slug)
  const payDetails = usePayDetails(slug)

  const [step, setStep] = useState<'details' | 'payment'>('details')
  const [fulfilment, setFulfilment] = useState<'delivery' | 'pickup' | null>(null)
  const [addressChoice, setAddressChoice] = useState<string | null | undefined>(undefined)
  const [typed, setTyped] = useState<Partial<AddressInput>>({})
  const [remember, setRemember] = useState(false)
  const [date, setDate] = useState('')
  const [notes, setNotes] = useState('')
  const [method, setMethod] = useState<'upi' | 'cod' | 'online' | null>(null)
  const [errors, setErrors] = useState<CheckoutErrors>({})
  const [utr, setUtr] = useState('')
  const [paid, setPaid] = useState(false)
  const savedList = saved.data ?? []
  const addressId = addressChoice === undefined ? (savedList[0]?.id ?? null) : addressChoice
  const quote = useDeliveryQuote(slug, pincodeFor(addressId, savedList, typed.pincode))

  const back = { from: storefrontPath(slug, 'checkout') }
  const bar = {
    slug,
    title: (step === 'details' ? 'Checkout' : 'Payment'),
    cart: false,
    back: step === 'details' ? storefrontPath(slug, 'cart') : () => setStep('details'),
  }
  if (status === 'signedOut')
    return <Navigate to={storefrontPath(slug, 'login')} replace state={back} />
  if (
    status === 'loading' ||
    shop.isPending ||
    catalog.isPending ||
    ctx.isPending ||
    saved.isPending ||
    profile.isPending
  )
    return (
      <StorePage {...bar}>
        <Skeleton className="m-4 h-72" />
      </StorePage>
    )
  if (ctx.data && !ctx.data.has_customer_profile && !ctx.data.is_owner)
    return <Navigate to={storefrontPath(slug, 'signup')} replace state={back} />
  if (shop.isError || catalog.isError)
    return (
      <StorePage {...bar}>
        <div className="p-4">
          <ErrorState
            error={shop.error ?? catalog.error}
            onRetry={() => void Promise.all([shop.refetch(), catalog.refetch()])}
          />
        </div>
      </StorePage>
    )
  if (!shop.data || !catalog.data) return <ShopNotFound />
  if (cart.lines.length === 0) return <Navigate to={storefrontPath(slug, 'cart')} replace />

  const fulfilments = fulfilmentOptions(shop.data)
  const payments = paymentOptions(shop.data)
  const chosenFulfilment = fulfilment ?? fulfilments[0] ?? 'delivery'
  const chosenMethod = method ?? payments[0] ?? 'cod'
  const chosenDate = date || shop.data.earliest_date
  const address: AddressInput = {
    ...blank,
    name: profile.data?.name ?? '',
    phone: profile.data?.phone ? profile.data.phone.slice(-10) : '',
    ...typed,
  }
  const lines = priceCart(cart, catalog.data)
  const totals = estimateTotals(lines, shopWithQuote(shop.data, quote.data), chosenFulfilment)
  const notDelivered = chosenFulfilment === 'delivery' && quote.data?.deliverable === false
  const stuck =
    !shop.data.accepts_orders ||
    lines.some((l) => l.status === 'unavailable') ||
    totals.belowMinimum ||
    notDelivered
  const input = {
    fulfilment: chosenFulfilment,
    addressId,
    address,
    requestedFor: chosenDate,
    notes,
    method: chosenMethod,
  }
  const picked = savedList.find((a) => a.id === addressId)
  const delivery = chosenFulfilment === 'delivery'
  const summary = {
    mode: chosenFulfilment,
    name: delivery ? (picked?.name ?? address.name) : (profile.data?.name ?? ''),
    phone: delivery
      ? shortPhone(picked?.phone ?? address.phone)
      : shortPhone(profile.data?.phone ?? ''),
    address: delivery ? addressLine(picked ?? address) : (shop.data.pickup_address ?? ''),
  }

  // The UPI card before Place Order: only for a UPI order, or the advance of a Pay on Delivery order, and only when the details loaded.
  const advancePercent = shop.data.cod_advance_percent ?? 0
  const upiAmount =
    chosenMethod === 'upi' ? totals.total : chosenMethod === 'cod' && advancePercent > 0 ? advanceFor(totals.total, advancePercent) : 0
  const payUpi = payDetails.data?.upi_id
  const upi =
    payUpi && upiAmount > 0
      ? { amount: upiAmount, shopName: shop.data.name, details: { upi_id: payUpi, payee_name: payDetails.data?.payee_name ?? null } }
      : null
  const utrError = upi !== null && utrProblem(utr) !== null

  function onContinue() {
    const found = shop.data ? validateCheckout(input, shop.data) : {}
    setErrors(found)
    if (!hasErrors(found)) setStep('payment')
  }

  return (
    <StorePage {...bar} className="gap-4 px-4 pb-10 pt-4">
      <StepDots current={step === 'details' ? 2 : 3} />
      {step === 'details' ? (
        <DetailsStep
          fulfilments={fulfilments}
          fulfilment={chosenFulfilment}
          onFulfilment={setFulfilment}
          pickupAddress={shop.data.pickup_address ?? null}
          saved={savedList}
          addressId={addressId}
          onAddressChoice={setAddressChoice}
          address={address}
          onAddress={(p) => {
            setTyped((s) => ({ ...s, ...p }))
            setErrors({})
          }}
          notes={notes}
          onNotes={setNotes}
          remember={remember}
          onRemember={setRemember}
          date={chosenDate}
          onDate={(v) => {
            setDate(v)
            setErrors({})
          }}
          range={dateRange(shop.data)}
          earliest={shop.data.earliest_date}
          errors={errors}
          notice={notDelivered ? tp('checkout.noDelivery') : null}
          onContinue={onContinue}
        />
      ) : (
        <PaymentStep
          summary={summary}
          totals={totals}
          methods={payments}
          method={chosenMethod}
          onMethod={setMethod}
          blocked={notDelivered ? tp('checkout.noDelivery') : stuck ? tp('checkout.stuck') : null}
          failure={place.isError ? place.error.message : null}
          advancePercent={advancePercent}
          upi={upi}
          utr={utr}
          onUtr={(v) => {
            setUtr(v)
            if (v !== '') setPaid(true) // typing a UTR means they paid
          }}
          utrError={utrError}
          paid={paid}
          onPaid={setPaid}
          placing={place.isPending}
          onPlace={() => place.mutate({ input, remember, claim: upi && paid ? utr : null })}
        />
      )}
    </StorePage>
  )
}
