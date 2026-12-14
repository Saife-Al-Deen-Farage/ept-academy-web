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

export function useAllProfiles() {
  return useQuery({
    queryKey: ['profiles', 'all'],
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
