import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '../../../components/ui'
import { queryKeys } from '../../../lib/queryKeys'
import { useAuth } from '../../auth/useAuth'
import { connectGateway, disconnectGateway, fetchGateway, setGatewayEnabled, testGateway } from '../api'

export function useGateway() {
  const { client } = useAuth()
  return useQuery({ queryKey: queryKeys.gateway, queryFn: () => fetchGateway(client) })
}

/** Every gateway change re-reads the connection (and the shop, whose publish checks may depend on it). */
export function useGatewayActions() {
  const { client } = useAuth()
  const qc = useQueryClient()
  const refresh = () =>
    Promise.all([qc.invalidateQueries({ queryKey: queryKeys.gateway }), qc.invalidateQueries({ queryKey: queryKeys.shop })])

  const connect = useMutation({
    mutationFn: (a: Parameters<typeof connectGateway>[1]) => connectGateway(client, a),
    onSuccess: async () => {
      toast.success('Saved. Now press Test connection.')
      await refresh()
    },
  })
  const enable = useMutation({
    mutationFn: (on: boolean) => setGatewayEnabled(client, on),
    onSuccess: async (_g, on) => {
      toast.success(on ? 'Online payments are on' : 'Online payments are off')
      await refresh()
    },
  })
  const disconnect = useMutation({
    mutationFn: () => disconnectGateway(client),
    onSuccess: async () => {
      toast.success('Disconnected. Customers pay the usual way again.')
      await refresh()
    },
  })
  const test = useMutation({
    mutationFn: () => testGateway(client),
    onSuccess: async (r) => {
      if (r.ok) toast.success('Connected. You can switch online payments on.')
      else toast.error(r.message ?? 'The provider did not accept the keys.')
      await refresh()
    },
  })
  return { connect, enable, disconnect, test }
}
