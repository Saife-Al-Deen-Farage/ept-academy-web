import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { deleteAvatar, uploadAvatar } from '@/lib/storage'
import type { Certificate, PaymentMethod, PaymentPurpose, PaymentStatus, Profile, TableUpdate, UserRole } from '@/types/db'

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

export interface AdminUserEnrollmentItem {
  id: string
  course_id: string
  status: string
  requested_at: string
  decision_reason: string | null
  courseTitle: string
  coursePrice: number
  paidCash: number
  pendingCash: number
  remaining: number
  remainingAfterPending: number
}

export interface AdminUserPaymentItem {
  id: string
  purpose: PaymentPurpose
  course_id: string | null
  scholarship_enrollment_id: string | null
  installment_number: number | null
  amount_egp: number
  discount_egp: number
  status: PaymentStatus
  method: PaymentMethod
  submitted_at: string
  decision_reason: string | null
  courseTitle: string | null
  promoCode: string | null
  promoAffiliate: string | null
}

export interface AdminUserRoomItem {
  roomId: string
  title_ar: string
  is_active: boolean
  is_paid: boolean
  approved_price_egp: number
  is_members_only: boolean
  scheduled_at: string | null
  isOpenForUser: boolean
  accessTags: string[]
  attendedAt: string | null
  ticketStatus: string | null
}

export interface AdminUserActivityData {
  enrollments: AdminUserEnrollmentItem[]
  openCourses: AdminUserEnrollmentItem[]
  otherEnrollments: AdminUserEnrollmentItem[]
  payments: AdminUserPaymentItem[]
  totalApprovedPaid: number
  scholarships: Array<{
    id: string
    status: string
    installments_count: number
    total_price_egp: number
    requested_at: string
    scholarship_programs?: { title_ar: string } | null
  }>
  vipSubscriptions: Array<{
    id: string
    plan_id: string
    amount_egp: number
    status: PaymentStatus
    starts_at: string | null
    ends_at: string | null
    created_at: string
    vip_plans?: { title_ar: string; duration_days: number } | null
  }>
  orders: Array<{
    id: string
    status: string
    amount_egp: number
    submitted_at: string
    products?: { title_ar: string } | null
  }>
  attempts: Array<{
    id: string
    score: number
    passed: boolean
    submitted_at: string
    exams: { title_ar: string }
  }>
  certificates: Certificate[]
  userRooms: AdminUserRoomItem[]
  publicOpenRooms: Array<{
    id: string
    title_ar: string
    scheduled_at: string | null
  }>
}

export function useAdminUserActivity(userId: string | undefined) {
  return useQuery({
    queryKey: ['admin-user-activity', userId],
    enabled: Boolean(userId),
    queryFn: async (): Promise<AdminUserActivityData | null> => {
      if (!userId) return null
      const [
        enrRes,
        payRes,
        scholRes,
        vipRes,
        ordRes,
        attRes,
        examsRes,
        certRes,
        roomsRes,
        ticketsRes,
        regsRes,
      ] = await Promise.all([
        supabase
          .from('enrollments')
          .select('id, course_id, status, requested_at, decision_reason, courses(id, title_ar, price_egp)')
          .eq('student_id', userId)
          .order('requested_at', { ascending: false }),
        supabase
          .from('payments')
          .select('id, purpose, course_id, scholarship_enrollment_id, installment_number, amount_egp, discount_egp, status, method, submitted_at, decision_reason, courses(title_ar), promo_codes(code, affiliate_name)')
          .eq('student_id', userId)
          .order('submitted_at', { ascending: false }),
        supabase
          .from('scholarship_enrollments')
          .select('id, status, installments_count, total_price_egp, requested_at, scholarship_programs(title_ar)')
          .eq('student_id', userId)
          .order('requested_at', { ascending: false }),
        supabase
          .from('vip_subscriptions')
          .select('id, plan_id, amount_egp, status, starts_at, ends_at, created_at, vip_plans(title_ar, duration_days)')
          .eq('student_id', userId)
          .order('created_at', { ascending: false }),
        supabase
          .from('product_orders')
          .select('id, status, amount_egp, submitted_at, products(title_ar)')
          .eq('student_id', userId)
          .order('submitted_at', { ascending: false }),
        supabase
          .from('exam_attempts')
          .select('id, exam_id, score, passed, submitted_at')
          .eq('student_id', userId)
          .order('submitted_at', { ascending: false }),
        supabase.from('exams').select('id, title_ar'),
        supabase
          .from('certificates')
          .select('*')
          .eq('student_id', userId)
          .order('created_at', { ascending: false }),
        supabase
          .from('live_rooms')
          .select('id, title_ar, is_active, is_paid, approved_price_egp, is_members_only, allowed_member_ids, scheduled_at, instructor_id')
          .order('created_at', { ascending: false }),
        supabase
          .from('room_tickets')
          .select('id, room_id, amount_egp, status, created_at')
          .eq('student_id', userId)
          .order('created_at', { ascending: false }),
        supabase
          .from('room_registrations')
          .select('id, room_id, attended_at')
          .eq('student_id', userId)
          .order('attended_at', { ascending: false }),
      ])

      const examTitleMap = new Map((examsRes.data ?? []).map((e) => [e.id, e.title_ar]))

      const rawPayments = (payRes.data ?? []) as unknown as Array<{
        id: string
        purpose: PaymentPurpose
        course_id: string | null
        scholarship_enrollment_id: string | null
        installment_number: number | null
        amount_egp: number
        discount_egp: number
        status: PaymentStatus
        method: PaymentMethod
        submitted_at: string
        decision_reason: string | null
        courses?: { title_ar: string } | null
        promo_codes?: { code: string; affiliate_name: string } | null
      }>

      const payments: AdminUserPaymentItem[] = rawPayments.map((p) => ({
        id: p.id,
        purpose: p.purpose,
        course_id: p.course_id,
        scholarship_enrollment_id: p.scholarship_enrollment_id,
        installment_number: p.installment_number,
        amount_egp: Number(p.amount_egp) || 0,
        discount_egp: Number(p.discount_egp) || 0,
        status: p.status,
        method: p.method,
        submitted_at: p.submitted_at,
        decision_reason: p.decision_reason,
        courseTitle: p.courses?.title_ar ?? null,
        promoCode: p.promo_codes?.code ?? null,
        promoAffiliate: p.promo_codes?.affiliate_name ?? null,
      }))

      const totalApprovedPaid = payments
        .filter((p) => p.status === 'approved')
        .reduce((sum, p) => sum + p.amount_egp, 0)

      const rawEnrollments = (enrRes.data ?? []) as unknown as Array<{
        id: string
        course_id: string
        status: string
        requested_at: string
        decision_reason: string | null
        courses?: { id: string; title_ar: string; price_egp: number } | null
      }>

      const enrollments: AdminUserEnrollmentItem[] = rawEnrollments.map((e) => {
        const coursePrice = Number(e.courses?.price_egp) || 0
        const coursePayments = payments.filter((p) => p.purpose === 'course' && p.course_id === e.course_id)
        const approved = coursePayments.filter((p) => p.status === 'approved')
        const pending = coursePayments.filter((p) => p.status === 'pending')
        const paidCash = approved.reduce((s, p) => s + p.amount_egp, 0)
        const coveredApproved = approved.reduce((s, p) => s + p.amount_egp + p.discount_egp, 0)
        const pendingCash = pending.reduce((s, p) => s + p.amount_egp, 0)
        const coveredPending = pending.reduce((s, p) => s + p.amount_egp + p.discount_egp, 0)
        const remaining = Math.max(0, coursePrice - coveredApproved)
        const remainingAfterPending = Math.max(0, coursePrice - coveredApproved - coveredPending)
        return {
          id: e.id,
          course_id: e.course_id,
          status: e.status,
          requested_at: e.requested_at,
          decision_reason: e.decision_reason,
          courseTitle: e.courses?.title_ar ?? 'دورة',
          coursePrice,
          paidCash,
          pendingCash,
          remaining,
          remainingAfterPending,
        }
      })

      const openCourses = enrollments.filter((e) => e.status === 'approved')
      const otherEnrollments = enrollments.filter((e) => e.status !== 'approved')

      const ticketsByRoom = new Map<string, { status: string; amount_egp: number }>()
      for (const t of ticketsRes.data ?? []) {
        if (!ticketsByRoom.has(t.room_id)) {
          ticketsByRoom.set(t.room_id, { status: t.status, amount_egp: Number(t.amount_egp) || 0 })
        }
      }

      const regsByRoom = new Map<string, string>()
      for (const r of regsRes.data ?? []) {
        if (!regsByRoom.has(r.room_id)) {
          regsByRoom.set(r.room_id, r.attended_at)
        }
      }

      const allRooms = roomsRes.data ?? []
      const userRoomIdSet = new Set<string>()
      const userRooms: AdminUserRoomItem[] = []
      const publicOpenRooms: Array<{ id: string; title_ar: string; scheduled_at: string | null }> = []

      for (const room of allRooms) {
        const isInstructor = room.instructor_id === userId
        const isAddedMember = Array.isArray(room.allowed_member_ids) && room.allowed_member_ids.includes(userId)
        const ticket = ticketsByRoom.get(room.id) ?? null
        const attendedAt = regsByRoom.get(room.id) ?? null
        const isAssociated = isInstructor || isAddedMember || ticket !== null || attendedAt !== null

        if (isAssociated) {
          userRoomIdSet.add(room.id)
          const accessTags: string[] = []
          if (isInstructor) accessTags.push('مدرب الغرفة')
          if (isAddedMember) accessTags.push('مضاف للغرفة الخاصة')
          if (ticket?.status === 'approved') accessTags.push('تذكرة معتمدة')
          else if (ticket?.status === 'pending') accessTags.push('تذكرة قيد المراجعة')
          else if (ticket?.status === 'rejected') accessTags.push('تذكرة مرفوضة')
          if (attendedAt) accessTags.push('مسجل حضور')

          const isOpenForUser =
            Boolean(room.is_active) &&
            (isInstructor ||
              isAddedMember ||
              ticket?.status === 'approved' ||
              (!room.is_paid && !room.is_members_only))

          userRooms.push({
            roomId: room.id,
            title_ar: room.title_ar,
            is_active: Boolean(room.is_active),
            is_paid: Boolean(room.is_paid),
            approved_price_egp: Number(room.approved_price_egp) || 0,
            is_members_only: Boolean(room.is_members_only),
            scheduled_at: room.scheduled_at,
            isOpenForUser,
            accessTags,
            attendedAt,
            ticketStatus: ticket?.status ?? null,
          })
        } else if (room.is_active && !room.is_paid && !room.is_members_only) {
          publicOpenRooms.push({
            id: room.id,
            title_ar: room.title_ar,
            scheduled_at: room.scheduled_at,
          })
        }
      }

      return {
        enrollments,
        openCourses,
        otherEnrollments,
        payments,
        totalApprovedPaid,
        scholarships: (scholRes.data ?? []) as unknown as AdminUserActivityData['scholarships'],
        vipSubscriptions: (vipRes.data ?? []) as unknown as AdminUserActivityData['vipSubscriptions'],
        orders: (ordRes.data ?? []) as unknown as AdminUserActivityData['orders'],
        attempts: (attRes.data ?? []).map((a) => ({
          id: a.id,
          score: a.score,
          passed: a.passed,
          submitted_at: a.submitted_at,
          exams: { title_ar: examTitleMap.get(a.exam_id) ?? 'امتحان' },
        })),
        certificates: (certRes.data ?? []) as Certificate[],
        userRooms,
        publicOpenRooms,
      }
    },
  })
}
