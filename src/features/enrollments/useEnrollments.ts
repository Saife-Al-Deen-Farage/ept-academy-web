import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Course, Enrollment, Profile } from '@/types/db'

export type EnrollmentWithDetails = Enrollment & {
  courses: Pick<Course, 'id' | 'title_ar' | 'price_egp' | 'duration_text' | 'require_invite_code'> | null
  profiles?: Pick<Profile, 'id' | 'full_name' | 'phone'> | null
}

export function useMyEnrollments(studentId: string | undefined) {
  return useQuery({
    queryKey: ['enrollments', 'mine', studentId],
    enabled: Boolean(studentId),
    queryFn: async (): Promise<EnrollmentWithDetails[]> => {
      if (!studentId) return []
      const { data, error } = await supabase
        .from('enrollments')
        .select('*, courses(id, title_ar, price_egp, duration_text, require_invite_code)')
        .eq('student_id', studentId)
        .order('requested_at', { ascending: false })
      if (error) throw error
      return data as EnrollmentWithDetails[]
    },
  })
}

export function usePendingEnrollments(enabled = true) {
  return useQuery({
    queryKey: ['enrollments', 'pending'],
    enabled,
    queryFn: async (): Promise<EnrollmentWithDetails[]> => {
      const { data, error } = await supabase
        .from('enrollments')
        .select(
          '*, courses(id, title_ar, price_egp, duration_text), profiles!enrollments_student_id_fkey(id, full_name, phone)'
        )
        .eq('status', 'pending')
        .order('requested_at', { ascending: true })
      if (error) throw error
      return data as EnrollmentWithDetails[]
    },
  })
}

export function useRequestEnrollment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      studentId: string
      courseId: string
      note?: string
      promoCodeId?: string | null
      promoCode?: string | null
      discountEgp?: number
    }) => {
      const { error } = await supabase.from('enrollments').insert({
        student_id: params.studentId,
        course_id: params.courseId,
        note: params.note ?? null,
        promo_code_id: params.promoCodeId ?? null,
        promo_code: params.promoCode?.trim().toUpperCase() || null,
        discount_egp: params.discountEgp ?? 0,
      })
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['enrollments'] })
    },
  })
}

export function useDecideEnrollment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      id: string
      status: 'approved' | 'rejected'
      decidedBy: string
      reason?: string
    }) => {
      const { error } = await supabase
        .from('enrollments')
        .update({
          status: params.status,
          decided_by: params.decidedBy,
          decided_at: new Date().toISOString(),
          decision_reason: params.reason?.trim() || null,
        })
        .eq('id', params.id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['enrollments'] })
      queryClient.invalidateQueries({ queryKey: ['admin-counts'] })
    },
  })
}

export function useCancelEnrollment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('enrollments')
        .update({ status: 'cancelled' })
        .eq('id', id)
        .eq('status', 'pending')
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['enrollments'] })
      queryClient.invalidateQueries({ queryKey: ['admin-counts'] })
    },
  })
}
