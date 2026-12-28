import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type {
  Presentation,
  PresentationAccessMode,
  PresentationAccessRequest,
  PresentationItem,
} from '@/types/db'

export interface PresentationAccessResult {
  granted: boolean
  status:
    | 'admin'
    | 'granted'
    | 'pending'
    | 'rejected'
    | 'password_required'
    | 'wrong_password'
    | 'email_required'
    | 'enrollment_required'
    | 'admin_only'
    | 'not_found'
  allow_download: boolean
  is_admin: boolean
}

export const PRESENTATION_ACCESS_MODE_LABELS: Record<
  PresentationAccessMode,
  { label: string; short: string; desc: string; tone: 'neutral' | 'approved' | 'gold' | 'pending' | 'rejected' }
> = {
  admin_only: {
    label: 'خاص بي فقط (الأدمن)',
    short: 'خاص بالأدمن',
    desc: 'لا يراه أو يفتحه إلا أنت (الأدمن) فقط — مناسب قبل المحاضرة أو للمراجعة.',
    tone: 'rejected',
  },
  public: {
    label: 'مفتوح للجميع',
    short: 'مفتوح للكل',
    desc: 'أي زائر أو طالب يمكنه فتح العرض مباشرة بدون كلمة سر أو تسجيل.',
    tone: 'approved',
  },
  enrolled_only: {
    label: 'لمشتركي الحدث / الدورة فقط',
    short: 'للمشتركين فقط',
    desc: 'يفتح تلقائياً فقط للطلاب المقبولين والمسجلين في الدورة المرتبطة.',
    tone: 'neutral',
  },
  password_open: {
    label: 'بكلمة سر (دخول فوري لأي شخص معه الباسورد)',
    short: 'كلمة سر عامة',
    desc: 'يكفي إدخال الإيميل وكلمة السر الصحيحة ليفتح العرض فوراً دون انتظار موافقة.',
    tone: 'gold',
  },
  password_approval: {
    label: 'بكلمة سر + موافقتي على كل إيميل',
    short: 'كلمة سر + موافقة',
    desc: 'الأعلى أماناً: حتى بعد إدخال كلمة السر الصحيحة، لا يفتح إلا بعد أن تقبل إيميله من لوحة الأدمن.',
    tone: 'pending',
  },
}

// Local typed client alias so newly migrated tables work seamlessly without full DB codegen
const db = supabase as any

function normalizePresentation(row: any): Presentation {
  return {
    ...row,
    items: Array.isArray(row?.items) ? (row.items as PresentationItem[]) : [],
  } as Presentation
}

export function usePresentations(includeUnpublished = false) {
  return useQuery({
    queryKey: ['presentations', { includeUnpublished }],
    queryFn: async () => {
      let query = db
        .from('presentations')
        .select('*')
        .order('created_at', { ascending: false })
      if (!includeUnpublished) query = query.eq('is_published', true)
      const { data, error } = await query
      if (error) throw error
      return ((data ?? []) as any[]).map(normalizePresentation)
    },
  })
}

export function usePresentationBySlug(slug?: string) {
  return useQuery({
    queryKey: ['presentation', slug],
    enabled: Boolean(slug),
    queryFn: async () => {
      const { data, error } = await db
        .from('presentations')
        .select('*')
        .eq('slug', slug!)
        .maybeSingle()
      if (error) throw error
      return data ? normalizePresentation(data) : null
    },
  })
}

export function useCoursePresentations(courseId?: string) {
  return useQuery({
    queryKey: ['presentations', 'course', courseId],
    enabled: Boolean(courseId),
    queryFn: async () => {
      const { data, error } = await db
        .from('presentations')
        .select('*')
        .eq('course_id', courseId!)
        .eq('is_published', true)
        .order('created_at', { ascending: false })
      if (error) throw error
      return ((data ?? []) as any[]).map(normalizePresentation)
    },
  })
}

export function usePresentationSecretAdmin(presentationId?: string, enabled = true) {
  return useQuery({
    queryKey: ['presentation-secret', presentationId],
    enabled: Boolean(presentationId && enabled),
    queryFn: async () => {
      const { data, error } = await db
        .from('presentation_secrets')
        .select('*')
        .eq('presentation_id', presentationId!)
        .maybeSingle()
      if (error) throw error
      return (data?.access_password as string) ?? ''
    },
  })
}

export function usePresentationRequestsAdmin(presentationId?: string, enabled = true) {
  return useQuery({
    queryKey: ['presentation-requests', presentationId || 'all'],
    enabled,
    queryFn: async () => {
      let query = db
        .from('presentation_access_requests')
        .select('*')
        .order('created_at', { ascending: false })
      if (presentationId) query = query.eq('presentation_id', presentationId)
      const { data, error } = await query
      if (error) throw error
      return (data ?? []) as PresentationAccessRequest[]
    },
  })
}

export function usePendingPresentationRequestsCount(enabled = true) {
  return useQuery({
    queryKey: ['presentation-requests', 'pending-count'],
    enabled,
    queryFn: async () => {
      const { count, error } = await db
        .from('presentation_access_requests')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'pending')
      if (error) throw error
      return count ?? 0
    },
  })
}

export async function checkPresentationAccessRpc(
  presentationId: string,
  email?: string | null,
): Promise<PresentationAccessResult> {
  const { data, error } = await db.rpc('check_presentation_access', {
    p_presentation_id: presentationId,
    p_email: email || null,
  })
  if (error) throw error
  return data as PresentationAccessResult
}

export async function requestPresentationAccessRpc(params: {
  presentationId: string
  email: string
  fullName?: string
  password?: string
}): Promise<PresentationAccessResult> {
  const { data, error } = await db.rpc('request_presentation_access', {
    p_presentation_id: params.presentationId,
    p_email: params.email,
    p_full_name: params.fullName ?? '',
    p_password: params.password ?? '',
  })
  if (error) throw error
  return data as PresentationAccessResult
}

export function useSavePresentation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id?: string
      slug: string
      course_id: string | null
      title_ar: string
      subtitle_ar: string
      session_label: string
      hub_path: string
      items: PresentationItem[]
      access_mode: PresentationAccessMode
      allow_download: boolean
      is_published: boolean
      access_password?: string
      created_by?: string | null
    }) => {
      const payload = {
        slug: input.slug.trim().toLowerCase(),
        course_id: input.course_id || null,
        title_ar: input.title_ar.trim(),
        subtitle_ar: input.subtitle_ar.trim(),
        session_label: input.session_label.trim(),
        hub_path: input.hub_path.trim(),
        items: input.items,
        access_mode: input.access_mode,
        allow_download: input.allow_download,
        is_published: input.is_published,
        updated_at: new Date().toISOString(),
        ...(input.id ? {} : { created_by: input.created_by ?? null }),
      }

      let presId = input.id
      if (presId) {
        const { error } = await db.from('presentations').update(payload).eq('id', presId)
        if (error) throw error
      } else {
        const { data, error } = await db.from('presentations').insert(payload).select('id').single()
        if (error) throw error
        presId = data.id
      }

      if (typeof input.access_password === 'string') {
        const { error: secErr } = await db.from('presentation_secrets').upsert(
          {
            presentation_id: presId,
            access_password: input.access_password.trim(),
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'presentation_id' },
        )
        if (secErr) throw secErr
      }

      return presId as string
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['presentations'] })
      qc.invalidateQueries({ queryKey: ['presentation'] })
      qc.invalidateQueries({ queryKey: ['presentation-secret'] })
    },
  })
}

export function useDeletePresentation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.from('presentations').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['presentations'] })
    },
  })
}

export function useDecidePresentationRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      id: string
      status: 'approved' | 'rejected'
      adminNote?: string
      decidedBy?: string | null
    }) => {
      const { error } = await db
        .from('presentation_access_requests')
        .update({
          status: input.status,
          admin_note: input.adminNote?.trim() || null,
          decided_by: input.decidedBy ?? null,
          decided_at: new Date().toISOString(),
        })
        .eq('id', input.id)
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['presentation-requests'] })
    },
  })
}

export function usePreApprovePresentationEmail() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: {
      presentationId: string
      email: string
      fullName?: string
      decidedBy?: string | null
    }) => {
      const normalized = input.email.trim().toLowerCase()
      const { data: existing } = await db
        .from('presentation_access_requests')
        .select('id')
        .eq('presentation_id', input.presentationId)
        .ilike('email', normalized)
        .maybeSingle()

      if (existing?.id) {
        const { error } = await db
          .from('presentation_access_requests')
          .update({
            status: 'approved',
            full_name: input.fullName?.trim() || undefined,
            password_verified: true,
            decided_by: input.decidedBy ?? null,
            decided_at: new Date().toISOString(),
          })
          .eq('id', existing.id)
        if (error) throw error
      } else {
        const { error } = await db.from('presentation_access_requests').insert({
          presentation_id: input.presentationId,
          email: normalized,
          full_name: input.fullName?.trim() || '',
          status: 'approved',
          password_verified: true,
          decided_by: input.decidedBy ?? null,
          decided_at: new Date().toISOString(),
        })
        if (error) throw error
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['presentation-requests'] })
    },
  })
}

export function useDeletePresentationRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await db.from('presentation_access_requests').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['presentation-requests'] })
    },
  })
}
