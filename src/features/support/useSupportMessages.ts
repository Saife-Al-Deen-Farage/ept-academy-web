import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { AdminSupportInboxRow, SupportMessage } from '@/types/db'

export function useMySupportMessages(studentId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['support-messages', 'mine', studentId],
    enabled: Boolean(studentId) && enabled,
    refetchInterval: 8000,
    queryFn: async (): Promise<SupportMessage[]> => {
      if (!studentId) return []
      const { data, error } = await supabase
        .from('support_messages')
        .select('*')
        .eq('student_id', studentId)
        .order('created_at', { ascending: true })
      if (error) throw error
      return data
    },
  })
}

export function useSendStudentSupportMessage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: { studentId: string; studentEmail: string; body: string }) => {
      const { error } = await supabase.from('support_messages').insert({
        student_id: params.studentId,
        sender_id: params.studentId,
        sender_role: 'student',
        student_email: params.studentEmail,
        body: params.body.trim(),
        is_read_by_admin: false,
        is_read_by_student: true,
      })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['support-messages'] }),
  })
}

export function useMarkSupportReadByStudent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (studentId: string) => {
      const { error } = await supabase
        .from('support_messages')
        .update({ is_read_by_student: true })
        .eq('student_id', studentId)
        .eq('is_read_by_student', false)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['support-messages'] }),
  })
}

export function useAdminSupportInbox(enabled: boolean) {
  return useQuery({
    queryKey: ['support-messages', 'admin'],
    enabled,
    refetchInterval: 8000,
    queryFn: async (): Promise<AdminSupportInboxRow[]> => {
      const { data, error } = await supabase.rpc('get_admin_support_inbox')
      if (error) throw error
      return (data ?? []) as AdminSupportInboxRow[]
    },
  })
}

export function useSendAdminSupportReply() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: { adminId: string; studentId: string; body: string }) => {
      const { error } = await supabase.from('support_messages').insert({
        student_id: params.studentId,
        sender_id: params.adminId,
        sender_role: 'admin',
        body: params.body.trim(),
        is_read_by_admin: true,
        is_read_by_student: false,
      })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['support-messages'] }),
  })
}

export function useMarkSupportReadByAdmin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (studentId: string) => {
      const { error } = await supabase
        .from('support_messages')
        .update({ is_read_by_admin: true })
        .eq('student_id', studentId)
        .eq('is_read_by_admin', false)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['support-messages'] }),
  })
}

export function useSendBulkSupportMessage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: { studentIds: string[]; body: string }) => {
      const { data, error } = await supabase.rpc('send_bulk_support_message', {
        p_student_ids: params.studentIds,
        p_body: params.body.trim(),
      })
      if (error) throw error
      return Number(data) || 0
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['support-messages'] }),
  })
}
