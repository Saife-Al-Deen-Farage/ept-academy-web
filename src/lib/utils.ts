import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatEgp(amount: number | null | undefined): string {
  return `${Number(amount ?? 0).toLocaleString('ar-EG', { maximumFractionDigits: 2 })} ج.م`
}

export function formatNumberAr(value: number): string {
  return Number(value).toLocaleString('ar-EG')
}

export function formatDateAr(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export function formatDateTimeAr(iso: string | null | undefined): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

/** Format "HH:MM" or "HH:MM:SS" as 12-hour Arabic time (ص / م). */
export function formatTime12Ar(timeStr: string | null | undefined): string {
  if (!timeStr) return '—'
  const [hRaw, mRaw] = timeStr.split(':')
  const h = Number(hRaw)
  const m = Number(mRaw ?? 0)
  if (Number.isNaN(h) || Number.isNaN(m)) return timeStr
  const suffix = h >= 12 ? 'م' : 'ص'
  const h12 = h % 12 || 12
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`
}

/** Converts an ISO string to the value format of <input type="datetime-local">. */
export function toDateTimeLocal(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Converts a <input type="datetime-local"> value to ISO (or null when empty). */
export function fromDateTimeLocal(value: string): string | null {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

/** Only allow internal paths and http(s) links (blocks javascript: and similar). */
export function safeUrl(url: string | null | undefined): string | null {
  if (!url) return null
  const trimmed = url.trim()
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.startsWith('/\\')) return trimmed
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.toString()
  } catch {
    return null
  }
  return null
}

export function isInternalUrl(url: string): boolean {
  return url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/\\')
}

/** Build a wa.me link from a phone number in any format. */
export function whatsappLink(phone: string, text?: string): string | null {
  let digits = phone.replace(/\D/g, '')
  if (!digits) return null
  if (digits.startsWith('00')) {
    digits = digits.slice(2)
  }
  const normalized = digits.startsWith('0') ? `20${digits.slice(1)}` : digits
  const query = text ? `?text=${encodeURIComponent(text)}` : ''
  return `https://wa.me/${normalized}${query}`
}

/** Split a textarea value into a clean list (one item per line). */
export function linesToList(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

export function getErrorMessage(err: unknown, fallback = 'حدث خطأ غير متوقع'): string {
  if (err instanceof Error && err.message) return err.message
  if (typeof err === 'object' && err && 'message' in err) {
    const message = (err as { message?: unknown }).message
    if (typeof message === 'string' && message) return message
  }
  return fallback
}

/** First name only, or full name — used for public display (honors wall). */
export function displayName(fullName: string, mode: 'full' | 'first'): string {
  const clean = fullName.trim().replace(/\s+/g, ' ')
  if (mode === 'first') return clean.split(' ')[0] ?? clean
  return clean
}

/** Extract an InstaPay payment URL (e.g. https://ipn.eg/...) from mixed text. */
export function extractInstaPayUrl(raw: string | null | undefined): string | null {
  if (!raw) return null
  const match = raw.match(/https?:\/\/[^\s]+/i)
  return match ? safeUrl(match[0]) : null
}
