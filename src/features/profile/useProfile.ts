import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { deleteAvatar, uploadAvatar } from '@/lib/storage'
import type { Profile, TableUpdate, UserRole } from '@/types/db'

export type ProfileUpdate = Pick<
  TableUpdate<'profiles'>,
  'full_name' | 'phone' | 'occupation' | 'institution_name' | 'education_stage' | 'grade_level' | 'birth_date'
>

export function useUpdateMyProfile(userId: string | undefined) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (updates: ProfileUpdate) => {
      if (!userId) throw new Error('يجب تسجيل الدخول')
      const { error } = await supabase.from('profiles').update(updates).eq('id', userId)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profile'] }),
  })
}

export function useChangeMyAvatar(userId: string | undefined) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: { file: File; previousPath: string | null }) => {
      if (!userId) throw new Error('يجب تسجيل الدخول')
      const path = await uploadAvatar(params.file, userId)
      const { error } = await supabase.from('profiles').update({ avatar_path: path }).eq('id', userId)
      if (error) throw error
      if (params.previousPath && !/^https?:\/\//.test(params.previousPath)) {
        // Best effort clean-up of the old photo in storage.
        await deleteAvatar(params.previousPath).catch(() => undefined)
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profile'] }),
  })
}

// ---------- Admin ----------

export function useAllProfiles(enabled = true) {
  return useQuery({
    queryKey: ['profiles', 'all'],
    enabled,
    queryFn: async (): Promise<Profile[]> => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

/** Admin moderation: remove an inappropriate profile photo. */
export function useRemoveAvatar() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (profile: Pick<Profile, 'id' | 'avatar_path'>) => {
      if (profile.avatar_path) {
        await deleteAvatar(profile.avatar_path).catch(() => undefined)
      }
      const { error } = await supabase.from('profiles').update({ avatar_path: null }).eq('id', profile.id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profiles'] })
      queryClient.invalidateQueries({ queryKey: ['profile'] })
    },
  })
}

export function useChangeRole() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: { id: string; role: UserRole }) => {
      const { error } = await supabase.from('profiles').update({ role: params.role }).eq('id', params.id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profiles'] }),
  })
}

export function useUpdateUserPermissions() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: { id: string; permissions: Record<string, Record<string, boolean>> }) => {
      const { error } = await supabase
        .from('profiles')
        .update({ permissions: params.permissions })
        .eq('id', params.id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['profiles'] })
      queryClient.invalidateQueries({ queryKey: ['profile'] })
    },
  })
}

export function useAdminUserActivity(userId: string | undefined) {
  return useQuery({
    queryKey: ['admin-user-activity', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      if (!userId) return null
      const [enrRes, scholRes, ordRes, attRes, examsRes, certRes] = await Promise.all([
        supabase.from('enrollments').select('id, status, requested_at, courses(title_ar)').eq('student_id', userId).order('requested_at', { ascending: false }),
        supabase.from('scholarship_enrollments').select('id, status, total_price_egp, requested_at, scholarship_programs(title_ar)').eq('student_id', userId).order('requested_at', { ascending: false }),
        supabase.from('product_orders').select('id, status, amount_egp, submitted_at, products(title_ar)').eq('student_id', userId).order('submitted_at', { ascending: false }),
        supabase.from('exam_attempts').select('id, exam_id, score, passed, submitted_at').eq('student_id', userId).order('submitted_at', { ascending: false }),
        supabase.from('exams').select('id, title_ar'),
        supabase.from('certificates').select('*').eq('student_id', userId).order('created_at', { ascending: false }),
      ])
      const examTitleMap = new Map((examsRes.data ?? []).map((e) => [e.id, e.title_ar]))
      return {
        enrollments: (enrRes.data ?? []) as unknown as Array<{ id: string; status: string; courses?: { title_ar: string } | null }>,
        scholarships: (scholRes.data ?? []) as unknown as Array<{ id: string; status: string; total_price_egp: number; scholarship_programs?: { title_ar: string } | null }>,
        orders: (ordRes.data ?? []) as unknown as Array<{ id: string; status: string; amount_egp: number; products?: { title_ar: string } | null }>,
        attempts: (attRes.data ?? []).map((a) => ({
          id: a.id,
          score: a.score,
          passed: a.passed,
          submitted_at: a.submitted_at,
          exams: { title_ar: examTitleMap.get(a.exam_id) ?? 'امتحان' },
        })),
        certificates: certRes.data ?? [],
      }
    },
  })
}
