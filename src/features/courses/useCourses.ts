import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Course, Database, Department } from '@/types/db'

export type CourseWithDepartment = Course & {
  departments: Pick<Department, 'id' | 'slug' | 'name_ar' | 'name_en'> | null
}

export function useDepartments() {
  return useQuery({
    queryKey: ['departments'],
    queryFn: async (): Promise<Department[]> => {
      const { data, error } = await supabase
        .from('departments')
        .select('*')
        .order('sort_order', { ascending: true })
      if (error) throw error
      return data
    },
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
        .single()
      if (error) throw error
      return data as CourseWithDepartment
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
