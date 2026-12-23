import { supabase } from '@/lib/supabase'

const RECEIPTS_BUCKET = 'receipts'
const PUBLIC_MEDIA_BUCKET = 'public-media'
const AVATARS_BUCKET = 'avatars'

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024
const MAX_MEDIA_BYTES = 5 * 1024 * 1024
const MAX_AVATAR_BYTES = 2 * 1024 * 1024

function fileExtension(file: File): string {
  const fromName = file.name.split('.').pop()?.toLowerCase()
  if (fromName && /^[a-z0-9]{2,5}$/.test(fromName)) return fromName
  return file.type.split('/').pop() || 'bin'
}

function uniqueName(file: File): string {
  return `${Date.now()}-${crypto.randomUUID()}.${fileExtension(file)}`
}

function assertSize(file: File, max: number) {
  if (file.size > max) {
    throw new Error(`حجم الملف كبير. الحد الأقصى ${Math.round(max / (1024 * 1024))} ميجابايت`)
  }
}

/**
 * Upload a payment receipt to the private bucket.
 * Signed-in users upload to "<uid>/..."; guests upload to "guest/...".
 */
export async function uploadReceipt(file: File, userId: string | null): Promise<string> {
  assertSize(file, MAX_RECEIPT_BYTES)
  const folder = userId ?? 'guest'
  const path = `${folder}/${uniqueName(file)}`
  const { error } = await supabase.storage.from(RECEIPTS_BUCKET).upload(path, file, { upsert: false })
  if (error) throw error
  return path
}

export async function getReceiptSignedUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(RECEIPTS_BUCKET).createSignedUrl(path, 300)
  if (error) throw error
  return data.signedUrl
}

export async function openReceipt(path: string): Promise<void> {
  const url = await getReceiptSignedUrl(path)
  if (typeof window !== 'undefined') {
    const isPdf = path.toLowerCase().split('?')[0].endsWith('.pdf')
    const handled = !window.dispatchEvent(
      new CustomEvent('ept:open-receipt', { detail: { url, isPdf }, cancelable: true }),
    )
    if (handled) return
  }
  window.open(url, '_blank', 'noopener,noreferrer')
}

/** Admin-only: upload an image to the public media bucket. Returns the storage path. */
export async function uploadPublicMedia(file: File, folder: string): Promise<string> {
  assertSize(file, MAX_MEDIA_BYTES)
  const path = `${folder}/${uniqueName(file)}`
  const { error } = await supabase.storage.from(PUBLIC_MEDIA_BUCKET).upload(path, file, { upsert: false })
  if (error) throw error
  return path
}

export function publicMediaUrl(path: string | null | undefined): string | null {
  if (!path) return null
  if (/^(https?:\/\/|\/)/.test(path)) return path
  return supabase.storage.from(PUBLIC_MEDIA_BUCKET).getPublicUrl(path).data.publicUrl
}

export async function uploadAvatar(file: File, userId: string): Promise<string> {
  assertSize(file, MAX_AVATAR_BYTES)
  const path = `${userId}/${uniqueName(file)}`
  const { error } = await supabase.storage.from(AVATARS_BUCKET).upload(path, file, { upsert: false })
  if (error) throw error
  return path
}

export async function deleteAvatar(path: string): Promise<void> {
  const { error } = await supabase.storage.from(AVATARS_BUCKET).remove([path])
  if (error) throw error
}

export function avatarUrl(path: string | null | undefined): string | null {
  if (!path) return null
  if (/^https?:\/\//.test(path)) return path
  return supabase.storage.from(AVATARS_BUCKET).getPublicUrl(path).data.publicUrl
}
