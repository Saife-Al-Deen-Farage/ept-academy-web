import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type {
  Payment,
  Profile,
  ScholarshipEnrollment,
  ScholarshipItem,
  ScholarshipProgram,
  TableInsert,
} from '@/types/db'

export type ScholarshipWithItems = ScholarshipProgram & { scholarship_items: ScholarshipItem[] }

type EnrollmentPayment = Pick<
  Payment,
  'id' | 'status' | 'amount_egp' | 'submitted_at' | 'decision_reason' | 'installment_number'
>

export type ScholarshipEnrollmentWithDetails = ScholarshipEnrollment & {
  scholarship_programs: Pick<ScholarshipProgram, 'id' | 'slug' | 'title_ar'> | null
  payments: EnrollmentPayment[]
  profiles?: Pick<
    Profile,
    'id' | 'full_name' | 'phone' | 'occupation' | 'institution_name' | 'education_stage' | 'grade_level'
  > | null
}

function sortItems(program: ScholarshipWithItems): ScholarshipWithItems {
  return {
    ...program,
    scholarship_items: [...(program.scholarship_items ?? [])].sort((a, b) => a.sort_order - b.sort_order),
  }
}

/** Published programs (featured first). */
export function useScholarshipPrograms() {
  return useQuery({
    queryKey: ['scholarships', 'published'],
    queryFn: async (): Promise<ScholarshipProgram[]> => {
      const { data, error } = await supabase
        .from('scholarship_programs')
        .select('*')
        .eq('is_published', true)
        .order('is_featured', { ascending: false })
        .order('sort_order', { ascending: true })
      if (error) throw error
      return data
    },
  })
}

export function useFeaturedScholarship() {
  const query = useScholarshipPrograms()
  return { ...query, data: query.data?.find((p) => p.is_featured) ?? null }
}

export function useScholarship(slug: string | undefined) {
  return useQuery({
    queryKey: ['scholarship', slug],
    enabled: Boolean(slug),
    queryFn: async (): Promise<ScholarshipWithItems | null> => {
      if (!slug) return null
      const { data, error } = await supabase
        .from('scholarship_programs')
        .select('*, scholarship_items(*)')
        .eq('slug', slug)
        .maybeSingle()
      if (error) throw error
      return data ? sortItems(data as ScholarshipWithItems) : null
    },
  })
}

const enrollmentSelect =
  '*, scholarship_programs(id, slug, title_ar), payments(id, status, amount_egp, submitted_at, decision_reason, installment_number)'

export function useMyScholarshipEnrollments(studentId: string | undefined) {
  return useQuery({
    queryKey: ['scholarship-enrollments', 'mine', studentId],
    enabled: Boolean(studentId),
    queryFn: async (): Promise<ScholarshipEnrollmentWithDetails[]> => {
      if (!studentId) return []
      const { data, error } = await supabase
        .from('scholarship_enrollments')
        .select(enrollmentSelect)
        .eq('student_id', studentId)
        .order('requested_at', { ascending: false })
      if (error) throw error
      return data as unknown as ScholarshipEnrollmentWithDetails[]
    },
  })
}

export function useRequestScholarship() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      programId: string
      studentId: string
      installmentsCount: number
      studentBirthDate: string | null
      guardianName: string
      guardianPhone: string
      note: string
    }) => {
      const { error } = await supabase.from('scholarship_enrollments').insert({
        program_id: params.programId,
        student_id: params.studentId,
        installments_count: params.installmentsCount,
        student_birth_date: params.studentBirthDate,
        guardian_name: params.guardianName.trim(),
        guardian_phone: params.guardianPhone.trim(),
        note: params.note.trim() || null,
      })
      if (error) {
        if (error.code === '23505') throw new Error('لديك طلب مفتوح بالفعل في هذه المنحة')
        throw error
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['scholarship-enrollments'] }),
  })
}

export function useCancelScholarshipRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('scholarship_enrollments')
        .update({ status: 'cancelled' })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['scholarship-enrollments'] }),
  })
}

// ---------- Admin ----------

export function useAllScholarshipPrograms() {
  return useQuery({
    queryKey: ['scholarships', 'all'],
    queryFn: async (): Promise<ScholarshipWithItems[]> => {
      const { data, error } = await supabase
        .from('scholarship_programs')
        .select('*, scholarship_items(*)')
        .order('sort_order', { ascending: true })
      if (error) throw error
      return (data as ScholarshipWithItems[]).map(sortItems)
    },
  })
}

function invalidateScholarships(queryClient: ReturnType<typeof useQueryClient>) {
  queryClient.invalidateQueries({ queryKey: ['scholarships'] })
  queryClient.invalidateQueries({ queryKey: ['scholarship'] })
}

export function useSaveScholarshipProgram() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: TableInsert<'scholarship_programs'> & { id?: string }) => {
      const { id, ...values } = payload
      if (id) {
        const { error } = await supabase.from('scholarship_programs').update(values).eq('id', id)
        if (error) throw error
        return
      }
      const { error } = await supabase.from('scholarship_programs').insert(values)
      if (error) throw error
    },
    onSuccess: () => invalidateScholarships(queryClient),
  })
}

export function useSaveScholarshipItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: TableInsert<'scholarship_items'> & { id?: string }) => {
      const { id, ...values } = payload
      if (id) {
        const { error } = await supabase.from('scholarship_items').update(values).eq('id', id)
        if (error) throw error
        return
      }
      const { error } = await supabase.from('scholarship_items').insert(values)
      if (error) throw error
    },
    onSuccess: () => invalidateScholarships(queryClient),
  })
}

export function useDeleteScholarshipItem() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('scholarship_items').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => invalidateScholarships(queryClient),
  })
}

export function useScholarshipEnrollmentsAdmin() {
  return useQuery({
    queryKey: ['scholarship-enrollments', 'admin'],
    queryFn: async (): Promise<ScholarshipEnrollmentWithDetails[]> => {
      const { data, error } = await supabase
        .from('scholarship_enrollments')
        .select(
          `${enrollmentSelect}, profiles!scholarship_enrollments_student_id_fkey(id, full_name, phone, occupation, institution_name, education_stage, grade_level)`
        )
        .order('requested_at', { ascending: false })
      if (error) throw error
      return data as unknown as ScholarshipEnrollmentWithDetails[]
    },
  })
}

export function useDecideScholarshipEnrollment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      id: string
      status: 'approved' | 'rejected' | 'completed'
      decidedBy: string
      reason?: string
    }) => {
      const { error } = await supabase
        .from('scholarship_enrollments')
        .update({
          status: params.status,
          decided_by: params.decidedBy,
          decided_at: new Date().toISOString(),
          decision_reason: params.reason?.trim() || null,
        })
        .eq('id', params.id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['scholarship-enrollments'] }),
  })
}
