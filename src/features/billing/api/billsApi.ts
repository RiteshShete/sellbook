import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { todayIST } from '../../../lib/dates'
import { throwIfError } from '../../../lib/dbError'
import { uuid } from '../../../lib/id'
import {
  BillSchema,
  BillSourceSchema,
  MAX_BILL_BYTES,
  type Bill,
  type BillSource,
  type BillState,
} from '../schemas'

const BUCKET = 'bills'

/** SQLSTATE from register_bill_revision: the order changed after the image was rendered. */
export const BILL_STALE = 'SB410'

export class BillStaleError extends Error {
  constructor() {
    super('The order changed while the bill was being made. Try again.')
  }
}

/** Assigns the bill number (once) and returns exactly what to print, with its content hash. */
export async function reserveBill(client: SupabaseClient, orderId: string): Promise<BillSource> {
  const { data, error } = await client.rpc('reserve_bill_number', { p_order: orderId })
  throwIfError(error)
  return BillSourceSchema.parse(data)
}

/** Uploads a rendered bill. Paths are unique and files are never overwritten (no upsert). */
export async function uploadBillImage(
  client: SupabaseClient,
  ownerId: string,
  orderId: string,
  png: Blob,
): Promise<string> {
  if (png.size > MAX_BILL_BYTES) {
    throw new Error(`The bill image is over ${MAX_BILL_BYTES / 1024} KB and cannot be saved.`)
  }
  // Storage policy requires <owner_id>/<yyyy>/<file>.
  const path = `${ownerId}/${todayIST().slice(0, 4)}/bill-${orderId}-${uuid()}.png`
  const { error } = await client.storage
    .from(BUCKET)
    .upload(path, png, { contentType: 'image/png', upsert: false })
  throwIfError(error)
  return path
}

export async function registerBill(
  client: SupabaseClient,
  orderId: string,
  path: string,
  hash: string,
): Promise<Bill> {
  const { data, error } = await client.rpc('register_bill_revision', {
    p_order: orderId,
    p_path: path,
    p_hash: hash,
  })
  if (error?.code === BILL_STALE) throw new BillStaleError()
  throwIfError(error)
  return BillSchema.parse(data)
}

export async function fetchBillState(client: SupabaseClient, orderId: string): Promise<BillState> {
  const [bills, hash] = await Promise.all([
    client
      .from('bills')
      .select('*')
      .eq('order_id', orderId)
      .order('revision', { ascending: false }),
    client.rpc('bill_content_hash', { p_order: orderId }),
  ])
  throwIfError(bills.error)
  throwIfError(hash.error)
  return { bills: z.array(BillSchema).parse(bills.data), currentHash: z.string().parse(hash.data) }
}

/**
 * Deletes this shop's bill pictures that are past their plan's retention (and uploads that never became a bill),
 * then marks the bills. Uses the shop's own session: a storage policy lets it delete only those files, so no
 * privileged key is involved. Returns how many files were handled.
 */
export async function tidyBillImages(client: SupabaseClient): Promise<number> {
  const { data, error } = await client.rpc('bill_files_to_purge')
  throwIfError(error)
  const paths = z.array(z.object({ path: z.string() })).parse(data).map((f) => f.path)
  if (paths.length === 0) return 0
  const removed = await client.storage.from(BUCKET).remove(paths)
  throwIfError(removed.error)
  // The database marks a bill only when its file is really gone, so passing every path is safe.
  const marked = await client.rpc('mark_bills_purged', { p_paths: paths })
  throwIfError(marked.error)
  return paths.length
}

/** Private bucket: download with the owner's session (never a public URL). */
export async function downloadBillImage(client: SupabaseClient, path: string): Promise<Blob> {
  const { data, error } = await client.storage.from(BUCKET).download(path)
  throwIfError(error)
  return z.instanceof(Blob).parse(data)
}

/** How long the bill link sent to a customer works. */
export const BILL_LINK_SECONDS = 7 * 24 * 60 * 60

/** A private link to a stored bill picture that stops working after 7 days (the bucket itself stays private). */
export async function signBillImage(client: SupabaseClient, path: string): Promise<string> {
  const { data, error } = await client.storage.from(BUCKET).createSignedUrl(path, BILL_LINK_SECONDS)
  throwIfError(error)
  return z.url().parse(data?.signedUrl)
}
