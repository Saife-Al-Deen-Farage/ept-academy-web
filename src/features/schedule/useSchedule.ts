import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { Course, CourseSchedule, Profile, ScheduleException, TableInsert } from '@/types/db'

export const dayNamesAr = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']

export type ScheduleWithDetails = CourseSchedule & {
  courses: Pick<Course, 'id' | 'title_ar'> | null
  profiles: Pick<Profile, 'id' | 'full_name'> | null
}

export function useSchedules() {
  return useQuery({
    queryKey: ['course-schedules'],
    queryFn: async (): Promise<ScheduleWithDetails[]> => {
      const { data, error } = await supabase
        .from('course_schedules')
        .select('*, courses(id, title_ar), profiles!course_schedules_instructor_id_fkey(id, full_name)')
        .order('day_of_week', { ascending: true })
        .order('start_time', { ascending: true })
      if (error) throw error
      return data as unknown as ScheduleWithDetails[]
    },
  })
}

export function useScheduleExceptions() {
  return useQuery({
    queryKey: ['schedule-exceptions'],
    queryFn: async (): Promise<ScheduleException[]> => {
      const { data, error } = await supabase
        .from('schedule_exceptions')
        .select('*')
        .order('session_date', { ascending: false })
        .limit(50)
      if (error) throw error
      return data
    },
  })
}

export function useSaveSchedule() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: TableInsert<'course_schedules'> & { id?: string }) => {
      const { id, ...values } = payload
      if (id) {
        const { error } = await supabase.from('course_schedules').update(values).eq('id', id)
        if (error) throw error
        return
      }
      const { error } = await supabase.from('course_schedules').insert(values)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['course-schedules'] }),
  })
}

export function useDeleteSchedule() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('course_schedules').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['course-schedules'] }),
  })
}

export function useCreateScheduleException() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: TableInsert<'schedule_exceptions'>) => {
      const { error } = await supabase.from('schedule_exceptions').insert(payload)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['schedule-exceptions'] })
      queryClient.invalidateQueries({ queryKey: ['student-notices'] })
    },
  })
}
