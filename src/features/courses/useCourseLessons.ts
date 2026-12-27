import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

export type LessonType = 'video' | 'playlist' | 'pdf' | 'link'

export interface CourseLesson {
  id: string
  course_id: string
  title_ar: string
  lesson_type: LessonType
  content_url: string
  is_free_preview: boolean
  sort_order: number
  created_at: string
}

export interface LessonProgress {
  id: string
  user_id: string
  lesson_id: string
  completed_at: string
}

export const lessonTypeLabels: Record<LessonType, string> = {
  video: 'فيديو (YouTube / Drive)',
  playlist: 'بلاي ليست يوتيوب',
  pdf: 'كتاب / ملف PDF (Drive)',
  link: 'رابط خارجي',
}

export function toEmbedUrl(url: string): string | null {
  try {
    const u = new URL(url)
    if (u.hostname.includes('youtube.com')) {
      const list = u.searchParams.get('list')
      const v = u.searchParams.get('v')
      if (list && !v) return `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(list)}`
      if (v) return `https://www.youtube.com/embed/${encodeURIComponent(v)}`
    }
    if (u.hostname === 'youtu.be') {
      const id = u.pathname.replace('/', '')
      if (id) return `https://www.youtube.com/embed/${encodeURIComponent(id)}`
    }
    if (u.hostname.includes('drive.google.com')) {
      const match = u.pathname.match(/\/file\/d\/([^/]+)/)
      if (match?.[1]) return `https://drive.google.com/file/d/${encodeURIComponent(match[1])}/preview`
    }
  } catch {
    return null
  }
  return null
}

const sb = supabase as unknown as {
  from: (t: string) => any
}

export function useCourseLessons(courseId: string | undefined) {
  return useQuery({
    queryKey: ['course-lessons', courseId],
    enabled: Boolean(courseId),
    queryFn: async (): Promise<CourseLesson[]> => {
      const { data, error } = await sb
        .from('course_lessons')
        .select('*')
        .eq('course_id', courseId)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true })
      if (error) throw error
      return (data ?? []) as CourseLesson[]
    },
  })
}

export function useCourseLessonCounts(enabled = true) {
  return useQuery({
    queryKey: ['course-lessons', 'counts-map'],
    enabled,
    queryFn: async (): Promise<Record<string, string[]>> => {
      const { data, error } = await sb
        .from('course_lessons')
        .select('id, course_id')
      if (error) throw error
      const map: Record<string, string[]> = {}
      for (const row of (data ?? []) as Array<{ id: string; course_id: string }>) {
        if (!map[row.course_id]) map[row.course_id] = []
        map[row.course_id].push(row.id)
      }
      return map
    },
  })
}

export function useMyLessonProgress(userId: string | undefined) {
  return useQuery({
    queryKey: ['lesson-progress', userId],
    enabled: Boolean(userId),
    queryFn: async (): Promise<LessonProgress[]> => {
      const { data, error } = await sb
        .from('lesson_progress')
        .select('*')
        .eq('user_id', userId)
      if (error) throw error
      return (data ?? []) as LessonProgress[]
    },
  })
}

export function useToggleLessonComplete() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (params: { userId: string; lessonId: string; completed: boolean }) => {
      if (params.completed) {
        const { error } = await sb
          .from('lesson_progress')
          .delete()
          .eq('user_id', params.userId)
          .eq('lesson_id', params.lessonId)
        if (error) throw error
      } else {
        const { error } = await sb
          .from('lesson_progress')
          .upsert(
            { user_id: params.userId, lesson_id: params.lessonId },
            { onConflict: 'user_id,lesson_id' },
          )
        if (error) throw error
      }
    },
    onSuccess: (_, v) => qc.invalidateQueries({ queryKey: ['lesson-progress', v.userId] }),
  })
}

export function useCreateLesson() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      courseId: string
      titleAr: string
      lessonType: LessonType
      contentUrl: string
      isFreePreview: boolean
      sortOrder: number
    }) => {
      const { error } = await sb.from('course_lessons').insert({
        course_id: params.courseId,
        title_ar: params.titleAr.trim(),
        lesson_type: params.lessonType,
        content_url: params.contentUrl.trim(),
        is_free_preview: params.isFreePreview,
        sort_order: params.sortOrder,
      })
      if (error) throw error
    },
    onSuccess: (_, v) => qc.invalidateQueries({ queryKey: ['course-lessons', v.courseId] }),
  })
}

export function useDeleteLesson() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (params: { id: string; courseId: string }) => {
      const { error } = await sb.from('course_lessons').delete().eq('id', params.id)
      if (error) throw error
    },
    onSuccess: (_, v) => qc.invalidateQueries({ queryKey: ['course-lessons', v.courseId] }),
  })
}
