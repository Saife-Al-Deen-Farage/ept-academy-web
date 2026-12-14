import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Announcement, AnnouncementPlacement, Honor, Partner, TableInsert } from '@/types/db'

type ContentTable = 'announcements' | 'honors' | 'partners'

/**
 * Public queries return only live / active rows (RLS enforces this too).
 * Admin queries (includeHidden = true) return everything for the signed-in admin.
 */
export function useAnnouncements(options: { placement?: AnnouncementPlacement; includeHidden?: boolean } = {}) {
  const { placement, includeHidden = false } = options
  return useQuery({
    queryKey: ['announcements', { placement, includeHidden }],
    queryFn: async (): Promise<Announcement[]> => {
      let query = supabase.from('announcements').select('*').order('sort_order', { ascending: true })
      if (placement) query = query.eq('placement', placement)
      const { data, error } = await query
      if (error) throw error
      if (includeHidden) return data
      // Extra client-side guard so an admin browsing the public site sees what visitors see.
      const now = Date.now()
      return data.filter(
        (a) =>
          a.is_active &&
          (!a.starts_at || new Date(a.starts_at).getTime() <= now) &&
          (!a.ends_at || new Date(a.ends_at).getTime() > now)
      )
    },
    refetchInterval: 60_000,
  })
}

export function useHonors(includeHidden = false) {
  return useQuery({
    queryKey: ['honors', { includeHidden }],
    queryFn: async (): Promise<Honor[]> => {
      let query = supabase.from('honors').select('*').order('sort_order', { ascending: true })
      if (!includeHidden) query = query.eq('is_active', true)
      const { data, error } = await query
      if (error) throw error
      return data
    },
  })
}

export function usePartners(includeHidden = false) {
  return useQuery({
    queryKey: ['partners', { includeHidden }],
    queryFn: async (): Promise<Partner[]> => {
      let query = supabase.from('partners').select('*').order('sort_order', { ascending: true })
      if (!includeHidden) query = query.eq('is_active', true)
      const { data, error } = await query
      if (error) throw error
      return data
    },
  })
}

function useSaveRow<T extends ContentTable>(table: T) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: TableInsert<T> & { id?: string }) => {
      const { id, ...values } = payload
      // The generic table name defeats the typed builder; the payload type is still checked by callers.
      const builder = supabase.from(table) as unknown as {
        update: (v: unknown) => { eq: (c: string, v: string) => Promise<{ error: Error | null }> }
        insert: (v: unknown) => Promise<{ error: Error | null }>
      }
      const { error } = id ? await builder.update(values).eq('id', id) : await builder.insert(values)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [table] }),
  })
}

function useDeleteRow(table: ContentTable) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from(table).delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [table] }),
  })
}

export const useSaveAnnouncement = () => useSaveRow('announcements')
export const useDeleteAnnouncement = () => useDeleteRow('announcements')
export const useSaveHonor = () => useSaveRow('honors')
export const useDeleteHonor = () => useDeleteRow('honors')
export const useSavePartner = () => useSaveRow('partners')
export const useDeletePartner = () => useDeleteRow('partners')
