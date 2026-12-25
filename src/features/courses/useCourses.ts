import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Course, Database, Department } from '@/types/db'

export type CourseWithDepartment = Course & {
  departments: Pick<Department, 'id' | 'slug' | 'name_ar' | 'name_en'> | null
}

export function useDepartments(includeInactive = false) {
  return useQuery({
    queryKey: ['departments', { includeInactive }],
    queryFn: async (): Promise<Department[]> => {
      let query = supabase
        .from('departments')
        .select('*')
        .order('sort_order', { ascending: true })
      if (!includeInactive) {
        query = query.eq('is_active', true)
      }
      const { data, error } = await query
      if (error) throw error
      return data
    },
  })
}

export function useSaveDepartment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (
      payload: Database['public']['Tables']['departments']['Insert'] & { id?: string },
    ) => {
      if (payload.id) {
        const { id, ...updates } = payload
        const { error } = await supabase.from('departments').update(updates).eq('id', id)
        if (error) throw error
        return
      }
      const { error } = await supabase.from('departments').insert(payload)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] })
      queryClient.invalidateQueries({ queryKey: ['courses'] })
    },
  })
}

export function useDeleteDepartment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('departments').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] })
      queryClient.invalidateQueries({ queryKey: ['courses'] })
    },
  })
}

export function useDeleteCourse() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('courses').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['courses'] }),
  })
}

export function useCourses(includeUnpublished = false) {
  return useQuery({
    queryKey: ['courses', { includeUnpublished }],
    queryFn: async (): Promise<CourseWithDepartment[]> => {
      let query = supabase
        .from('courses')
        .select('*, departments(id, slug, name_ar, name_en)')
        .order('sort_order', { ascending: true })

      if (!includeUnpublished) {
        query = query.eq('is_published', true)
      }

      const { data, error } = await query
      if (error) throw error
      return data as CourseWithDepartment[]
    },
  })
}

export function useCourse(courseId: string | undefined) {
  return useQuery({
    queryKey: ['course', courseId],
    enabled: Boolean(courseId),
    queryFn: async (): Promise<CourseWithDepartment | null> => {
      if (!courseId) return null
      const { data, error } = await supabase
        .from('courses')
        .select('*, departments(id, slug, name_ar, name_en)')
        .eq('id', courseId)
        .maybeSingle()
      if (error) throw error
      return data as CourseWithDepartment | null
    },
  })
}

export function useSaveCourse() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (
      payload: Database['public']['Tables']['courses']['Insert'] & { id?: string }
    ) => {
      if (payload.id) {
        const { id, ...updates } = payload
        const { data, error } = await supabase
          .from('courses')
          .update(updates)
          .eq('id', id)
          .select()
          .single()
        if (error) throw error
        return data
      }

      const { data, error } = await supabase
        .from('courses')
        .insert(payload)
        .select()
        .single()
      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['courses'] })
      queryClient.invalidateQueries({ queryKey: ['course'] })
    },
  })
}
