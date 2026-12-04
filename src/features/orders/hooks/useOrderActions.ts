import {
  useIsMutating,
  useMutation,
  useQueryClient,
  type QueryClient,
  type UseMutationResult,
} from '@tanstack/react-query'
import { toast } from '../../../components/ui'
import { invalidateOrders } from '../../../lib/invalidate'
import { queryKeys } from '../../../lib/queryKeys'
import { useAuth } from '../../auth/useAuth'
import { useCanWrite } from '../../plan/hooks/usePlan'
import { setOrderStatus, setPayment, setStatusWithCharges, type Charges } from '../api/ordersApi'
import { customerMessage, whatsappToCustomer } from '../customerOrders'
import { showTell } from '../components/tellCustomer'
import { moveMessage, paymentLabel, type PaymentState } from '../pipeline'
import type { Order, OrderStatus, OrderWithItems } from '../schemas'

type OrderRef = Pick<Order, 'id' | 'order_no' | 'version_no'>

interface StatusVars {
  order: OrderRef
  from: OrderStatus
  to: OrderStatus
  isUndo?: boolean
}

interface PaymentVars {
  order: OrderRef
  from: PaymentState
  to: PaymentState
  isUndo?: boolean
}

/** Status and payment mutations share this key so one order's buttons can wait for both. */
const ORDER_ACTION = ['orderAction'] as const

/** Highest version_no this device has seen per order (from any status or payment change). */
const seenVersion = new Map<string, number>()

/**
 * The order with the newest version we know of. An Undo toast holds the order as it was right
 * after its move; if a later change (payment, another move) bumped the version, using the old one
 * would fail as "changed on another device".
 */
function latest(qc: QueryClient, o: OrderRef): OrderRef {
  const cached = qc.getQueryData<OrderWithItems | null>(queryKeys.orders.detail(o.id))
  const version_no = Math.max(o.version_no, seenVersion.get(o.id) ?? 0, cached?.version_no ?? 0)
  return { ...o, version_no }
}

function remember(o: Order) {
  seenVersion.set(o.id, Math.max(o.version_no, seenVersion.get(o.id) ?? 0))
}

function isForOrder(variables: unknown, orderId: string): boolean {
  if (typeof variables !== 'object' || variables === null || !('order' in variables)) return false
  const { order } = variables
  return typeof order === 'object' && order !== null && 'id' in order && order.id === orderId
}

/**
 * True while a status or payment change for this order is running (and its refetch), or while the plan is read-only:
 * either way the order's action buttons must be off.
 */
export function useOrderBusy(orderId: string): boolean {
  const canWrite = useCanWrite()
  const running =
    useIsMutating({
      mutationKey: ORDER_ACTION,
      predicate: (m) => isForOrder(m.state.variables, orderId),
    }) > 0
  return running || !canWrite
}

/**
 * Status moves with an Undo toast. Toasts live in the hook-level callbacks so they still fire
 * when the card that started the move has already left the list (e.g. Delivery stack).
 */
export function useSetStatus() {
  const { client } = useAuth()
  const queryClient = useQueryClient()
  const m: UseMutationResult<Order, Error, StatusVars> = useMutation({
    mutationKey: ORDER_ACTION,
    mutationFn: (v: StatusVars) => setOrderStatus(client, v.order.id, v.to, v.order.version_no),
    onSuccess: (updated, v) => {
      remember(updated)
      if (v.isUndo) {
        toast.success('Undone')
        return
      }
      // A customer's order that is now ready: one tap tells them on WhatsApp.
      if (v.to === 'ready' && updated.source === 'customer') {
        const link = whatsappToCustomer(updated.customer_phone, customerMessage('ready', { name: updated.customer_name, no: updated.order_no, shop: '', total: updated.total }))
        if (link) showTell({ title: 'Tell the customer', link })
      }
      toast.success(moveMessage(updated.order_no, v.from, v.to), {
        action: {
          label: 'Undo',
          onClick: () =>
            m.mutate({ order: latest(queryClient, updated), from: v.to, to: v.from, isUndo: true }),
        },
      })
    },
    onSettled: () => invalidateOrders(queryClient),
  })
  return m
}

/** Payment changes (B2) with the same Undo pattern. */
export function useSetPayment() {
  const { client } = useAuth()
  const queryClient = useQueryClient()
  const m: UseMutationResult<Order, Error, PaymentVars> = useMutation({
    mutationKey: ORDER_ACTION,
    mutationFn: (v: PaymentVars) => setPayment(client, v.order.id, v.to, v.order.version_no),
    onSuccess: (updated, v) => {
      remember(updated)
      if (v.isUndo) {
        toast.success('Undone')
        return
      }
      toast.success(`#${updated.order_no}: ${paymentLabel(v.to)}`, {
        action: {
          label: 'Undo',
          onClick: () =>
            m.mutate({ order: latest(queryClient, updated), from: v.to, to: v.from, isUndo: true }),
        },
      })
    },
    onSettled: () => invalidateOrders(queryClient),
  })
  return m
}

interface DeliverVars {
  order: OrderRef & Pick<Order, 'status'>
  /** Paid online / cash at the door, or null to leave the payment as it is. */
  paid: Extract<PaymentState, { payment_status: 'paid' }> | null
  /** Corrected delivery charge and discount (unpaid orders only). */
  charges?: Charges
  /** The charges before this delivery; Undo puts them back. */
  before?: Charges
  isUndo?: boolean
}

/**
 * Delivered, and (when collected at the door) paid, in one tap with one Undo. Two saved steps
 * on the same order; if the payment step fails the order is still correctly delivered and the
 * error toasts, so the owner can mark the payment from the order.
 */
export function useDeliver() {
  const { client } = useAuth()
  const queryClient = useQueryClient()
  const m: UseMutationResult<Order, Error, DeliverVars> = useMutation({
    mutationKey: ORDER_ACTION,
    mutationFn: async ({ order, paid, charges, before, isUndo }: DeliverVars) => {
      if (!isUndo) {
        const delivered = charges
          ? await setStatusWithCharges(client, order.id, 'delivered', order.version_no, charges)
          : await setOrderStatus(client, order.id, 'delivered', order.version_no)
        remember(delivered)
        return paid ? setPayment(client, order.id, paid, delivered.version_no) : delivered
      }
      // Undo: payment back to not paid first (if it was set here), then back to the old status.
      let version = order.version_no
      if (paid) {
        const unpaid = { payment_status: 'pending', payment_mode: null } as const
        const o = await setPayment(client, order.id, unpaid, version)
        remember(o)
        version = o.version_no
      }
      return before
        ? setStatusWithCharges(client, order.id, order.status, version, before)
        : setOrderStatus(client, order.id, order.status, version)
    },
    onSuccess: (updated, v) => {
      remember(updated)
      if (v.isUndo) {
        toast.success('Undone')
        return
      }
      const payment = v.paid ? ` Â· ${paymentLabel(v.paid)}` : ''
      toast.success(`#${updated.order_no} delivered${payment}`, {
        action: {
          label: 'Undo',
          onClick: () =>
            m.mutate({
              order: { ...latest(queryClient, updated), status: v.order.status },
              paid: v.paid,
              before: v.charges && v.before,
              isUndo: true,
            }),
        },
      })
    },
    onSettled: () => invalidateOrders(queryClient),
  })
  return m
}
