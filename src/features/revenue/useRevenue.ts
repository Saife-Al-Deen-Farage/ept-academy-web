import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { RevenueEntry, RevenueSource } from '@/types/db'

export type RevenueRange = 'today' | '7d' | '30d' | 'month' | 'year' | 'all'

export const revenueRangeLabels: Record<RevenueRange, string> = {
  today: 'اليوم',
  '7d': 'آخر 7 أيام',
  '30d': 'آخر 30 يوم',
  month: 'هذا الشهر',
  year: 'هذه السنة',
  all: 'كل الوقت',
}

export function rangeStart(range: RevenueRange, now = new Date()): Date | null {
  const d = new Date(now)
  switch (range) {
    case 'today':
      d.setHours(0, 0, 0, 0)
      return d
    case '7d':
      d.setDate(d.getDate() - 7)
      return d
    case '30d':
      d.setDate(d.getDate() - 30)
      return d
    case 'month':
      return new Date(d.getFullYear(), d.getMonth(), 1)
    case 'year':
      return new Date(d.getFullYear(), 0, 1)
    default:
      return null
  }
}

/** Approved money only. The date used is when the admin approved it. */
export function useRevenueEntries(range: RevenueRange, specificMonth?: string) {
  return useQuery({
    queryKey: ['revenue', range, specificMonth || ''],
    queryFn: async (): Promise<RevenueEntry[]> => {
      let query = supabase.from('revenue_entries').select('*').order('decided_at', { ascending: false })
      if (specificMonth && /^\d{4}-\d{2}$/.test(specificMonth)) {
        const [y, m] = specificMonth.split('-').map(Number)
        const start = new Date(y, m - 1, 1)
        const end = new Date(y, m, 1)
        query = query.gte('decided_at', start.toISOString()).lt('decided_at', end.toISOString())
      } else {
        const start = rangeStart(range)
        if (start) query = query.gte('decided_at', start.toISOString())
      }
      const { data, error } = await query
      if (error) throw error
      return data
    },
  })
}

export function useDeleteRevenueEntry() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: { id: string; source: RevenueSource }) => {
      const table = params.source === 'product' ? 'product_orders' : 'payments'
      const { error } = await supabase.from(table).delete().eq('id', params.id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['revenue'] })
      queryClient.invalidateQueries({ queryKey: ['payments'] })
      queryClient.invalidateQueries({ queryKey: ['product-orders'] })
      queryClient.invalidateQueries({ queryKey: ['admin-counts'] })
    },
  })
}

export interface RevenueSummary {
  total: number
  count: number
  bySource: Record<RevenueSource, { total: number; count: number }>
}

export function summarizeRevenue(entries: RevenueEntry[]): RevenueSummary {
  const bySource: RevenueSummary['bySource'] = {
    course: { total: 0, count: 0 },
    scholarship: { total: 0, count: 0 },
    product: { total: 0, count: 0 },
    certificate: { total: 0, count: 0 },
  }
  let total = 0
  for (const entry of entries) {
    const amount = Number(entry.amount_egp) || 0
    total += amount
    const bucket = bySource[entry.source]
    if (bucket) {
      bucket.total += amount
      bucket.count += 1
    }
  }
  return { total, count: entries.length, bySource }
}

/** Revenue grouped by item (e.g. which product / course earned what). */
export function revenueByItem(entries: RevenueEntry[]) {
  const map = new Map<string, { source: RevenueSource; title: string; total: number; count: number }>()
  for (const e of entries) {
    const key = `${e.source}:${e.item_title}`
    const row = map.get(key) ?? { source: e.source, title: e.item_title || '—', total: 0, count: 0 }
    row.total += Number(e.amount_egp) || 0
    row.count += 1
    map.set(key, row)
  }
  return [...map.values()].sort((a, b) => b.total - a.total)
}

async function countRows(
  table: 'enrollments' | 'payments' | 'product_orders' | 'scholarship_enrollments',
  status: 'pending'
): Promise<number> {
  const { count, error } = await supabase
    .from(table)
    .select('id', { count: 'exact', head: true })
    .eq('status', status)
  if (error) throw error
  return count ?? 0
}

export function useAdminCounts(enabled = true) {
  return useQuery({
    queryKey: ['admin-counts'],
    enabled,
    queryFn: async () => {
      const [enrollments, payments, orders, scholarships, students] = await Promise.all([
        countRows('enrollments', 'pending'),
        countRows('payments', 'pending'),
        countRows('product_orders', 'pending'),
        countRows('scholarship_enrollments', 'pending'),
        supabase
          .from('profiles')
          .select('id', { count: 'exact', head: true })
          .eq('role', 'student')
          .then(({ count, error }) => {
            if (error) throw error
            return count ?? 0
          }),
      ])
      return { enrollments, payments, orders, scholarships, students }
    },
    refetchInterval: 60_000,
  })
}
