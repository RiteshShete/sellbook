import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '../../../components/ui'
import { queryKeys } from '../../../lib/queryKeys'
import { useAuth } from '../../auth/useAuth'
import { addBanner, fetchBanners, removeBanner, setBannerProduct } from '../api/bannersApi'

export function useBanners() {
  const { client } = useAuth()
  return useQuery({ queryKey: queryKeys.banners, queryFn: () => fetchBanners(client) })
}

/** One mutation per action; each re-reads the list when it finishes. Errors reach the owner as toasts (see providers). */
export function useBannerActions() {
  const { client, session } = useAuth()
  const queryClient = useQueryClient()
  const done = (message: string) => async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.banners })
    toast.success(message)
  }
  return {
    add: useMutation({
      mutationFn: (arg: { file: File; productId: string | null }) =>
        addBanner(client, session?.user.id ?? '', arg.file, arg.productId),
      onSuccess: done('Banner added'),
    }),
    relink: useMutation({
      mutationFn: (arg: { id: string; productId: string | null }) => setBannerProduct(client, arg.id, arg.productId),
      onSuccess: done('Link saved'),
    }),
    remove: useMutation({ mutationFn: (id: string) => removeBanner(client, id), onSuccess: done('Banner removed') }),
  }
}
