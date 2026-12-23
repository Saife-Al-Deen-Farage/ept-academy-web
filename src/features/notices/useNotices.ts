import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { StudentNotice, TableInsert, TableUpdate } from '@/types/db'

export function useMyNotices(enabled: boolean) {
  return useQuery({
    queryKey: ['student-notices', 'mine'],
    enabled,
    refetchInterval: 15000,
    queryFn: async (): Promise<StudentNotice[]> => {
      const { data, error } = await supabase
        .from('student_notices')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw error
      const now = Date.now()
      return data.filter((n) => !n.ends_at || new Date(n.ends_at).getTime() > now)
    },
  })
}

export function useAllNoticesAdmin() {
  return useQuery({
    queryKey: ['student-notices', 'admin'],
    queryFn: async (): Promise<StudentNotice[]> => {
      const { data, error } = await supabase
        .from('student_notices')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

export function useCreateNotice() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: TableInsert<'student_notices'>) => {
      const { error } = await supabase.from('student_notices').insert(payload)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['student-notices'] }),
  })
}

export function useUpdateNotice() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: { id: string; updates: TableUpdate<'student_notices'> }) => {
      const { error } = await supabase.from('student_notices').update(params.updates).eq('id', params.id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['student-notices'] }),
  })
}

export function useDeleteNotice() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('student_notices').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['student-notices'] }),
  })
}
