import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { throwIfError } from '../../../lib/dbError'
import { removeCatalogImages, uploadCatalogImage } from './shopApi'

export const MAX_BANNERS = 5

export const BannerSchema = z.object({
  id: z.guid(),
  image_path: z.string(),
  product_id: z.guid().nullable(),
})
export type Banner = z.infer<typeof BannerSchema>

export async function fetchBanners(client: SupabaseClient): Promise<Banner[]> {
  const { data, error } = await client
    .from('shop_banners')
    .select('id, image_path, product_id')
    .is('deleted_at', null)
    .order('sort_order')
    .order('created_at')
  throwIfError(error)
  return z.array(BannerSchema).parse(data)
}

/** Uploads the picture, then records it; a refused record (limit, plan) removes the picture again. */
export async function addBanner(client: SupabaseClient, ownerId: string, file: File, productId: string | null): Promise<void> {
  const path = await uploadCatalogImage(client, ownerId, 'banners', file, 'banner')
  const { error } = await client.rpc('add_banner', { p_image_path: path, p_product_id: productId })
  if (error) {
    await removeCatalogImages(client, [path], false).catch(() => undefined) // shortcut: a stray file is harmless and small
    throwIfError(error)
  }
}

export async function setBannerProduct(client: SupabaseClient, id: string, productId: string | null): Promise<void> {
  const { error } = await client.rpc('set_banner_product', { p_id: id, p_product_id: productId })
  throwIfError(error)
}

/** Removes the banner, then its picture (a picture that cannot be deleted is left behind, the banner is gone either way). */
export async function removeBanner(client: SupabaseClient, id: string): Promise<void> {
  const { data, error } = await client.rpc('remove_banner', { p_id: id })
  throwIfError(error)
  if (typeof data === 'string') await removeCatalogImages(client, [data], false).catch(() => undefined)
}
