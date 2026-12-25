import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { uploadPublicMedia, uploadReceipt } from '@/lib/storage'
import type {
  InstructorApplication,
  LeaderboardEntry,
  LiveRoom,
  PaymentMethod,
  RoomMessage,
  RoomRegistration,
  RoomTicket,
  WheelPrize,
} from '@/types/db'

// ---------- Instructor Applications ----------

export function useMyInstructorApplication(userId: string | undefined) {
  return useQuery({
    queryKey: ['instructor-app', 'mine', userId],
    enabled: Boolean(userId),
    queryFn: async (): Promise<InstructorApplication | null> => {
      if (!userId) return null
      const { data, error } = await supabase
        .from('instructor_applications')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle()
      if (error) throw error
      return data
    },
  })
}

export function useApplyInstructor() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      userId: string
      fullName: string
      phone: string
      departmentId: string | null
      specialtyAr: string
      bioAr: string
    }) => {
      const { error } = await supabase.from('instructor_applications').insert({
        user_id: params.userId,
        full_name: params.fullName.trim(),
        phone: params.phone.trim(),
        department_id: params.departmentId,
        specialty_ar: params.specialtyAr.trim(),
        bio_ar: params.bioAr.trim(),
      })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['instructor-app'] }),
  })
}

export function useInstructorAppsAdmin() {
  return useQuery({
    queryKey: ['instructor-app', 'admin'],
    refetchInterval: 10000,
    queryFn: async (): Promise<InstructorApplication[]> => {
      const { data, error } = await supabase
        .from('instructor_applications')
        .select('*')
        .order('submitted_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

export function useDecideInstructorApp() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: { id: string; userId: string; status: 'approved' | 'rejected'; reason?: string }) => {
      const { error } = await supabase
        .from('instructor_applications')
        .update({
          status: params.status,
          decision_reason: params.reason?.trim() || null,
          decided_at: new Date().toISOString(),
        })
        .eq('id', params.id)
      if (error) throw error

      if (params.status === 'approved') {
        const { error: roleErr } = await supabase
          .from('profiles')
          .update({ role: 'instructor', occupation: 'teacher' })
          .eq('id', params.userId)
        if (roleErr) throw roleErr
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['instructor-app'] })
      queryClient.invalidateQueries({ queryKey: ['profiles'] })
    },
  })
}

// ---------- Live Lecture Rooms ----------

export function useLiveRooms() {
  return useQuery({
    queryKey: ['live-rooms'],
    refetchInterval: 10000,
    queryFn: async (): Promise<LiveRoom[]> => {
      const { data, error } = await supabase
        .from('live_rooms')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

export function useCreateLiveRoom() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      instructorId: string
      departmentId: string | null
      titleAr: string
      descriptionAr: string
      meetingUrl: string
      scheduledAt: string | null
      isPaid: boolean
      requestedPriceEgp: number
      hasCertificate?: boolean
      certificateFeeEgp?: number
      coverFile: File | null
      isAdmin: boolean
    }) => {
      const coverPath = params.coverFile ? await uploadPublicMedia(params.coverFile, 'rooms') : null
      const { error } = await supabase.from('live_rooms').insert({
        instructor_id: params.instructorId,
        department_id: params.departmentId,
        title_ar: params.titleAr.trim(),
        description_ar: params.descriptionAr.trim(),
        meeting_url: params.meetingUrl.trim(),
        scheduled_at: params.scheduledAt,
        is_paid: params.isPaid,
        requested_price_egp: params.isPaid ? params.requestedPriceEgp : 0,
        approved_price_egp: params.isPaid && params.isAdmin ? params.requestedPriceEgp : 0,
        price_status: params.isAdmin ? 'approved' : 'pending',
        is_active: params.isAdmin,
        has_certificate: Boolean(params.hasCertificate),
        certificate_fee_egp: params.hasCertificate ? Math.max(0, Number(params.certificateFeeEgp) || 0) : 0,
        cover_path: coverPath,
      })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['live-rooms'] }),
  })
}

export function useDecideRoomPrice() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      id: string
      status: 'approved' | 'rejected'
      approvedPrice: number
      academyFeePercent: number
    }) => {
      const { error } = await supabase
        .from('live_rooms')
        .update({
          price_status: params.status,
          is_active: params.status === 'approved',
          approved_price_egp: params.approvedPrice,
          academy_fee_percent: params.academyFeePercent,
        })
        .eq('id', params.id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['live-rooms'] }),
  })
}

export function useUpdateLiveRoom() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      id: string
      titleAr?: string
      descriptionAr?: string
      meetingUrl?: string
      isActive?: boolean
      priceStatus?: 'pending' | 'approved' | 'rejected'
      coverFile?: File | null
      hasCertificate?: boolean
      certificateFeeEgp?: number
      certificateTitleAr?: string
      certificateRightsAr?: string
      certificateTemplateId?: string | null
      certificateApproved?: boolean
      isMembersOnly?: boolean
      allowedMemberIds?: string[]
    }) => {
      const updates: Partial<LiveRoom> = {}
      if (params.titleAr !== undefined) updates.title_ar = params.titleAr.trim()
      if (params.descriptionAr !== undefined) updates.description_ar = params.descriptionAr.trim()
      if (params.meetingUrl !== undefined) updates.meeting_url = params.meetingUrl.trim()
      if (params.isActive !== undefined) updates.is_active = params.isActive
      if (params.priceStatus !== undefined) updates.price_status = params.priceStatus
      if (params.hasCertificate !== undefined) updates.has_certificate = params.hasCertificate
      if (params.certificateFeeEgp !== undefined) updates.certificate_fee_egp = Math.max(0, Number(params.certificateFeeEgp) || 0)
      if (params.certificateTitleAr !== undefined) updates.certificate_title_ar = params.certificateTitleAr.trim()
      if (params.certificateRightsAr !== undefined) updates.certificate_rights_ar = params.certificateRightsAr.trim()
      if (params.certificateTemplateId !== undefined) updates.certificate_template_id = params.certificateTemplateId
      if (params.certificateApproved !== undefined) updates.certificate_approved = params.certificateApproved
      if (params.isMembersOnly !== undefined) updates.is_members_only = params.isMembersOnly
      if (params.allowedMemberIds !== undefined) updates.allowed_member_ids = params.allowedMemberIds
      if (params.coverFile) {
        updates.cover_path = await uploadPublicMedia(params.coverFile, 'rooms')
      }
      const { error } = await supabase.from('live_rooms').update(updates).eq('id', params.id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['live-rooms'] }),
  })
}

export function useDeleteLiveRoom() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('live_rooms').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['live-rooms'] }),
  })
}

export function useRoomAttendance(roomId: string | undefined) {
  return useQuery({
    queryKey: ['room-attendance', roomId],
    enabled: Boolean(roomId),
    queryFn: async (): Promise<RoomRegistration[]> => {
      if (!roomId) return []
      const { data, error } = await supabase
        .from('room_registrations')
        .select('*')
        .eq('room_id', roomId)
        .order('attended_at', { ascending: true })
      if (error) throw error
      return data
    },
  })
}

export function useJoinRoom() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      roomId: string
      studentId: string | null
      name: string
      phone: string
    }) => {
      const { error } = await supabase.from('room_registrations').insert({
        room_id: params.roomId,
        student_id: params.studentId,
        attendee_name: params.name.trim(),
        attendee_phone: params.phone.trim(),
      })
      if (error && error.code !== '23505') throw error
    },
    onSuccess: (_d, v) => queryClient.invalidateQueries({ queryKey: ['room-attendance', v.roomId] }),
  })
}

export function useRoomMessages(roomId: string | undefined) {
  return useQuery({
    queryKey: ['room-messages', roomId],
    enabled: Boolean(roomId),
    refetchInterval: 10_000,
    queryFn: async (): Promise<RoomMessage[]> => {
      if (!roomId) return []
      const { data, error } = await supabase
        .from('room_messages')
        .select('*')
        .eq('room_id', roomId)
        .order('created_at', { ascending: true })
      if (error) throw error
      return data
    },
  })
}

export function useSendRoomMessage() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: { roomId: string; senderId: string; body: string }) => {
      const { error } = await supabase.from('room_messages').insert({
        room_id: params.roomId,
        sender_id: params.senderId,
        body: params.body.trim(),
      })
      if (error) throw error
    },
    onSuccess: (_d, v) => queryClient.invalidateQueries({ queryKey: ['room-messages', v.roomId] }),
  })
}

// ---------- Leaderboard & Wheel ----------

export function useLeaderboard() {
  return useQuery({
    queryKey: ['leaderboard'],
    queryFn: async (): Promise<LeaderboardEntry[]> => {
      const { data, error } = await supabase.from('leaderboard_entries').select('*')
      if (error) throw error
      return data
    },
  })
}

export function useWheelPrizes() {
  return useQuery({
    queryKey: ['wheel-prizes'],
    queryFn: async (): Promise<WheelPrize[]> => {
      const { data, error } = await supabase
        .from('wheel_prizes')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true })
      if (error) throw error
      return data
    },
  })
}

export function useAwardPointsAdmin() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: { studentId: string; points: number; reason: string }) => {
      const { error } = await supabase.rpc('award_points', {
        p_student: params.studentId,
        p_points: params.points,
        p_reason: params.reason,
        p_ref_key: null,
      })
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leaderboard'] })
      queryClient.invalidateQueries({ queryKey: ['profiles'] })
    },
  })
}

// ---------- Paid Room Tickets & Commission Settlement ----------

export function useMyRoomTickets(studentId: string | undefined) {
  return useQuery({
    queryKey: ['room-tickets', 'mine', studentId],
    enabled: Boolean(studentId),
    queryFn: async (): Promise<RoomTicket[]> => {
      if (!studentId) return []
      const { data, error } = await supabase
        .from('room_tickets')
        .select('*')
        .eq('student_id', studentId)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

export function useSubmitRoomTicket() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      roomId: string
      studentId: string
      amountEgp: number
      method: PaymentMethod
      senderNumber: string
      receiptFile: File
    }) => {
      const receiptPath = await uploadReceipt(params.receiptFile, params.studentId)
      const { error } = await supabase.from('room_tickets').insert({
        room_id: params.roomId,
        student_id: params.studentId,
        amount_egp: params.amountEgp,
        method: params.method,
        sender_number: params.senderNumber.trim(),
        receipt_path: receiptPath,
        status: 'pending',
      })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['room-tickets'] }),
  })
}

export type RoomTicketAdminRow = RoomTicket & {
  profiles: { full_name: string; phone: string } | null
  live_rooms: { title_ar: string; instructor_id: string; academy_fee_percent: number } | null
}

export function useRoomTicketsAdmin(enabled: boolean) {
  return useQuery({
    queryKey: ['room-tickets', 'admin'],
    enabled,
    refetchInterval: 10000,
    queryFn: async (): Promise<RoomTicketAdminRow[]> => {
      const { data, error } = await supabase
        .from('room_tickets')
        .select('*, profiles!room_tickets_student_id_fkey(full_name, phone), live_rooms(title_ar, instructor_id, academy_fee_percent)')
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as unknown as RoomTicketAdminRow[]
    },
  })
}

export function useDecideRoomTicket() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      id: string
      status: 'approved' | 'rejected'
      amountEgp: number
      academyFeePercent: number
      decidedBy: string
      reason?: string
    }) => {
      const pct = Math.min(100, Math.max(0, Number(params.academyFeePercent) || 0))
      const academyFee = params.status === 'approved' ? Math.round(params.amountEgp * (pct / 100) * 100) / 100 : 0
      const instructorNet = params.status === 'approved' ? Math.max(0, Math.round((params.amountEgp - academyFee) * 100) / 100) : 0
      const { error } = await supabase
        .from('room_tickets')
        .update({
          status: params.status,
          academy_fee_egp: academyFee,
          instructor_net_egp: instructorNet,
          decided_by: params.decidedBy,
          decided_at: new Date().toISOString(),
          decision_reason: params.reason ?? null,
        })
        .eq('id', params.id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['room-tickets'] }),
  })
}

export function useRequestRoomCertificate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      room: LiveRoom
      studentId: string
      holderName: string
    }) => {
      if (!params.room.has_certificate || !params.room.certificate_approved) {
        throw new Error('شهادة هذه الورشة لم يتم اعتمادها وتصميمها من الإدارة بعد.')
      }
      const titleAr = params.room.certificate_title_ar?.trim() || `شهادة حضور: ${params.room.title_ar}`
      const rightsText =
        params.room.certificate_rights_ar?.trim() || 'شهادة حضور ومشاركة صادرة من أكاديمية EPT'
      const { data: existing } = await supabase
        .from('certificates')
        .select('id')
        .eq('student_id', params.studentId)
        .eq('title_ar', titleAr)
        .neq('status', 'rejected')
        .limit(1)
      if (existing && existing.length > 0) {
        throw new Error('لقد طلبت شهادة هذه الورشة بالفعل — يمكنك متابعتها من قسم شهاداتي.')
      }

      let tmpl: Record<string, unknown> | null = null
      if (params.room.certificate_template_id) {
        const { data } = await supabase
          .from('certificate_templates')
          .select('*')
          .eq('id', params.room.certificate_template_id)
          .maybeSingle()
        if (data) tmpl = data as Record<string, unknown>
      }
      if (!tmpl) {
        const { data } = await supabase
          .from('certificate_templates')
          .select('*')
          .eq('is_default', true)
          .limit(1)
          .maybeSingle()
        if (data) tmpl = data as Record<string, unknown>
      }

      const fee = Math.max(0, Number(params.room.certificate_fee_egp) || 0)
      const autoIssue = fee <= 0
      const { error } = await supabase.from('certificates').insert({
        student_id: params.studentId,
        exam_id: null,
        room_id: params.room.id,
        title_ar: titleAr,
        holder_name: params.holderName.trim(),
        provider_name: 'أكاديمية EPT',
        fee_egp: fee,
        fee_paid: autoIssue,
        status: autoIssue ? 'issued' : 'pending_fee',
        issued_at: autoIssue ? new Date().toISOString() : null,
        rights_text: rightsText,
        template_id: (tmpl?.id as string) ?? null,
        template_bg_color: (tmpl?.bg_color as string) || '#0B2C71',
        template_accent_color: (tmpl?.accent_color as string) || '#F6BC33',
        template_snapshot: tmpl ? (tmpl as never) : null,
      })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['certificates'] }),
  })
}
