import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { uploadPublicMedia, uploadReceipt } from '@/lib/storage'
import type { Certificate, CertificateStatus, CertificateTemplate, Exam, ExamAttempt, ExamQuestion, PaymentMethod, TableInsert, TableUpdate } from '@/types/db'
import type { CertificateLayoutConfig } from './certificateTemplates'

export function usePublishedExams(enabled: boolean) {
  return useQuery({
    queryKey: ['exams', 'published'],
    enabled,
    queryFn: async (): Promise<Exam[]> => {
      const { data, error } = await supabase
        .from('exams')
        .select('*')
        .eq('is_published', true)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

export function useExamQuestions(examId: string | undefined) {
  return useQuery({
    queryKey: ['exam-questions', examId],
    enabled: Boolean(examId),
    queryFn: async (): Promise<ExamQuestion[]> => {
      if (!examId) return []
      const { data, error } = await supabase
        .from('exam_questions')
        .select('*')
        .eq('exam_id', examId)
        .order('sort_order', { ascending: true })
      if (error) throw error
      return data
    },
  })
}

export function useMyAttempts(studentId: string | undefined) {
  return useQuery({
    queryKey: ['exam-attempts', studentId],
    enabled: Boolean(studentId),
    queryFn: async (): Promise<ExamAttempt[]> => {
      if (!studentId) return []
      const { data, error } = await supabase
        .from('exam_attempts')
        .select('*')
        .eq('student_id', studentId)
        .order('submitted_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

export function useSubmitExamAttempt() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: { examId: string; answers: Record<string, number> }) => {
      const { data, error } = await supabase.rpc('submit_exam_attempt', {
        p_exam_id: params.examId,
        p_answers: params.answers,
      })
      if (error) throw error
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exam-attempts'] })
      queryClient.invalidateQueries({ queryKey: ['profile'] })
      queryClient.invalidateQueries({ queryKey: ['leaderboard'] })
    },
  })
}

export function getBestAttemptScore(attempts: ExamAttempt[], examId: string | null | undefined): number | null {
  if (!examId) return null
  let best: number | null = null
  for (const a of attempts) {
    if (a.exam_id !== examId) continue
    if (best === null || a.score > best) best = a.score
  }
  return best
}

export function deduplicateStudentCerts(certs: Certificate[]): Certificate[] {
  const rank: Record<CertificateStatus, number> = {
    issued: 4,
    pending_review: 3,
    pending_fee: 2,
    rejected: 1,
  }
  const byKey = new Map<string, Certificate>()
  for (const c of certs) {
    const key = c.exam_id ? `exam:${c.exam_id}` : `id:${c.id}`
    const prev = byKey.get(key)
    if (!prev || rank[c.status] > rank[prev.status]) {
      byKey.set(key, c)
    }
  }
  return Array.from(byKey.values())
}

export function useTrackCertificateAction() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      certificateId: string
      action: 'print' | 'share'
      platform?: 'linkedin' | 'whatsapp' | 'facebook' | 'email'
    }) => {
      const { error } = await supabase.rpc('track_certificate_action', {
        p_certificate_id: params.certificateId,
        p_action: params.action,
        p_platform: params.platform ?? null,
      })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['certificates'] }),
  })
}

export function useMyCertificates(studentId: string | undefined) {
  return useQuery({
    queryKey: ['certificates', 'mine', studentId],
    enabled: Boolean(studentId),
    queryFn: async (): Promise<Certificate[]> => {
      if (!studentId) return []
      const { data, error } = await supabase
        .from('certificates')
        .select('*')
        .eq('student_id', studentId)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

export function useCertificateByCode(certCode: string | undefined) {
  return useQuery({
    queryKey: ['certificate', 'verify', certCode],
    enabled: Boolean(certCode),
    queryFn: async (): Promise<Certificate | null> => {
      if (!certCode) return null
      const { data, error } = await supabase
        .from('certificates')
        .select('*')
        .eq('cert_code', certCode.trim().toUpperCase())
        .maybeSingle()
      if (error) throw error
      return data
    },
  })
}

export function getEffectiveCertFee(exam: Exam, now = new Date()): {
  fee: number
  isPromoActive: boolean
  originalFee: number
  endsAt: Date | null
} {
  const originalFee = Number(exam.certificate_fee_egp) || 0
  if (exam.promo_fee_egp === null || exam.promo_fee_egp === undefined) {
    return { fee: originalFee, isPromoActive: false, originalFee, endsAt: null }
  }
  const start = exam.promo_starts_at ? new Date(exam.promo_starts_at) : null
  const end = exam.promo_ends_at ? new Date(exam.promo_ends_at) : null
  if (start && now < start) {
    return { fee: originalFee, isPromoActive: false, originalFee, endsAt: null }
  }
  if (end && now >= end) {
    return { fee: originalFee, isPromoActive: false, originalFee, endsAt: null }
  }
  return {
    fee: Math.max(0, Number(exam.promo_fee_egp) || 0),
    isPromoActive: true,
    originalFee,
    endsAt: end,
  }
}

export function useRequestCertificate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      studentId: string
      exam: Exam
      holderName: string
      proofFile?: File | null
    }) => {
      const { data: existing } = await supabase
        .from('certificates')
        .select('id')
        .eq('student_id', params.studentId)
        .eq('exam_id', params.exam.id)
        .neq('status', 'rejected')
        .limit(1)
      if (existing && existing.length > 0) {
        throw new Error('لقد طلبت هذه الشهادة بالفعل — يمكنك متابعتها أو سداد رسومها من قسم شهاداتي.')
      }

      let proofPath: string | null = null
      if (params.proofFile) {
        proofPath = await uploadReceipt(params.proofFile, params.studentId)
      }
      const effective = getEffectiveCertFee(params.exam)
      let finalFee = effective.fee
      if (params.exam.exam_kind === 'international_prep' && finalFee > 0) {
        const { data: intlRows } = await supabase
          .from('certificates')
          .select('id, fee_egp, fee_paid, status, exams!inner(exam_kind)')
          .eq('student_id', params.studentId)
          .neq('status', 'rejected')
          .eq('exams.exam_kind', 'international_prep')
        const paidIntl = (intlRows ?? []).filter(
          (r: { fee_egp: number; fee_paid?: boolean; status?: string }) =>
            Number(r.fee_egp) > 0 && (r.fee_paid === true || r.status === 'issued'),
        ).length
        const freeIntlUsed = (intlRows ?? []).filter(
          (r: { fee_egp: number; status?: string }) => Number(r.fee_egp) === 0 && r.status === 'issued',
        ).length
        if (Math.floor(paidIntl / 2) > freeIntlUsed) {
          finalFee = 0
        }
      }

      if (finalFee > 0) {
        const { data: vipSubs } = await supabase
          .from('vip_subscriptions')
          .select('status, ends_at, vip_plans(cert_discount_percent)')
          .eq('student_id', params.studentId)
          .eq('status', 'approved')
        const nowIso = Date.now()
        const maxDiscount = (vipSubs ?? []).reduce((best, sub) => {
          const valid = !sub.ends_at || new Date(sub.ends_at).getTime() > nowIso
          if (!valid) return best
          const pct = Number((sub.vip_plans as { cert_discount_percent?: number } | null)?.cert_discount_percent) || 0
          return Math.max(best, pct)
        }, 0)
        if (maxDiscount > 0) {
          finalFee = Math.max(0, Math.round(finalFee * (100 - Math.min(100, maxDiscount)) / 100 * 100) / 100)
        }
      }
      const needsFee = finalFee > 0
      const autoIssue = !needsFee && !params.exam.external_provider && !proofPath && params.exam.cert_auto_issue !== false
      const savedBg = typeof window !== 'undefined' ? localStorage.getItem('ept_cert_bg') || '#0B2C71' : '#0B2C71'
      const savedAccent = typeof window !== 'undefined' ? localStorage.getItem('ept_cert_accent') || '#F6BC33' : '#F6BC33'

      // Snapshot the exam's template (or default template) at the moment the student earns it
      let matchedTpl: CertificateTemplate | null = null
      if (params.exam.template_id) {
        const { data } = await supabase
          .from('certificate_templates')
          .select('*')
          .eq('id', params.exam.template_id)
          .limit(1)
          .maybeSingle()
        matchedTpl = data
      } else {
        const { data } = await supabase
          .from('certificate_templates')
          .select('*')
          .eq('is_default', true)
          .limit(1)
          .maybeSingle()
        matchedTpl = data
      }

      const templateSnapshot = matchedTpl
        ? {
            bg_image_path: matchedTpl.bg_image_path,
            bg_color: matchedTpl.bg_color,
            accent_color: matchedTpl.accent_color,
            layout: matchedTpl.layout,
          }
        : null

      // Resolve training hours: exam.training_hours first, then linked course.training_hours
      let resolvedHours: number | null =
        params.exam.training_hours && params.exam.training_hours > 0
          ? Math.round(params.exam.training_hours)
          : null
      if (resolvedHours === null && params.exam.course_id) {
        const { data: courseRow } = await supabase
          .from('courses')
          .select('training_hours')
          .eq('id', params.exam.course_id)
          .maybeSingle()
        if (courseRow?.training_hours && courseRow.training_hours > 0) {
          resolvedHours = Math.round(courseRow.training_hours)
        }
      }

      const { error } = await supabase.from('certificates').insert({
        student_id: params.studentId,
        exam_id: params.exam.id,
        title_ar: params.exam.certificate_title_ar || params.exam.title_ar,
        holder_name: params.holderName.trim(),
        provider_name: params.exam.external_provider || 'أكاديمية EPT',
        external_proof_path: proofPath,
        fee_egp: finalFee,
        fee_paid: autoIssue,
        status: autoIssue ? 'issued' : needsFee ? 'pending_fee' : 'pending_review',
        issued_at: autoIssue ? new Date().toISOString() : null,
        template_bg_color: matchedTpl?.bg_color || savedBg,
        template_accent_color: matchedTpl?.accent_color || savedAccent,
        template_id: matchedTpl?.id ?? params.exam.template_id ?? null,
        template_snapshot: templateSnapshot,
        training_hours: resolvedHours,
        rights_text: params.exam.certificate_rights_ar,
      })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['certificates'] }),
  })
}

// ---------- Admin / Staff ----------

export function useAllExamsAdmin() {
  return useQuery({
    queryKey: ['exams', 'admin'],
    queryFn: async (): Promise<Exam[]> => {
      const { data, error } = await supabase.from('exams').select('*').order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

export function useSaveExam() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: TableInsert<'exams'> & { id?: string }) => {
      const { id, ...values } = payload
      if (id) {
        const { error } = await supabase.from('exams').update(values).eq('id', id)
        if (error) throw error
        return
      }
      const { error } = await supabase.from('exams').insert(values)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['exams'] }),
  })
}

export function useDeleteExam() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('exams').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['exams'] })
      queryClient.invalidateQueries({ queryKey: ['exam-questions'] })
    },
  })
}

export function useDeleteCertificate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('certificates').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['certificates'] }),
  })
}

export function useSaveQuestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: TableInsert<'exam_questions'>) => {
      const { error } = await supabase.from('exam_questions').insert(payload)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['exam-questions'] }),
  })
}

export function useSaveQuestionsBulk() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: TableInsert<'exam_questions'>[]) => {
      if (payload.length === 0) return 0
      const { error } = await supabase.from('exam_questions').insert(payload)
      if (error) throw error
      return payload.length
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['exam-questions'] }),
  })
}

export function useUpdateQuestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      id: string
      question_ar: string
      options: string[]
      correct_index: number
    }) => {
      const { id, ...values } = params
      const { error } = await supabase.from('exam_questions').update(values).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['exam-questions'] }),
  })
}

export function useSwapQuestionOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      first: { id: string; sort_order: number }
      second: { id: string; sort_order: number }
    }) => {
      const { first, second } = params
      const { error: err1 } = await supabase
        .from('exam_questions')
        .update({ sort_order: second.sort_order })
        .eq('id', first.id)
      if (err1) throw err1
      const { error: err2 } = await supabase
        .from('exam_questions')
        .update({ sort_order: first.sort_order })
        .eq('id', second.id)
      if (err2) throw err2
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['exam-questions'] }),
  })
}

export function useDeleteQuestion() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('exam_questions').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['exam-questions'] }),
  })
}

export function useDeleteQuestionsBulk() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (ids: string[]) => {
      if (ids.length === 0) return 0
      const { error } = await supabase.from('exam_questions').delete().in('id', ids)
      if (error) throw error
      return ids.length
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['exam-questions'] }),
  })
}

export function useShuffleSavedQuestions() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (questions: ExamQuestion[]) => {
      if (questions.length < 2) return
      const orders = questions.map((_, i) => i + 1)
      for (let i = orders.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[orders[i], orders[j]] = [orders[j], orders[i]]
      }
      await Promise.all(
        questions.map((q, idx) =>
          supabase.from('exam_questions').update({ sort_order: orders[idx] }).eq('id', q.id),
        ),
      )
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['exam-questions'] }),
  })
}

export function useSubmitCertificateFeePayment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      certificateId: string
      studentId: string
      amountEgp: number
      method: PaymentMethod
      senderNumber: string
      transferredAt: string | null
      receiptFile: File
      note?: string
    }) => {
      const receiptPath = await uploadReceipt(params.receiptFile, params.studentId)
      const { error } = await supabase.rpc('submit_certificate_fee_payment', {
        p_certificate_id: params.certificateId,
        p_amount_egp: params.amountEgp,
        p_method: params.method,
        p_sender_number: params.senderNumber,
        p_transferred_at: params.transferredAt ?? null,
        p_receipt_path: receiptPath,
        p_note: params.note ?? '',
      })
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['certificates'] })
      queryClient.invalidateQueries({ queryKey: ['payments'] })
    },
  })
}

export function useCertificateTemplates() {
  return useQuery({
    queryKey: ['certificate-templates'],
    queryFn: async (): Promise<CertificateTemplate[]> => {
      const { data, error } = await supabase
        .from('certificate_templates')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

export function useSaveCertificateTemplate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      id?: string
      nameAr: string
      bgImageFile?: File | null
      existingBgImagePath?: string | null
      bgColor: string
      accentColor: string
      layout: CertificateLayoutConfig
      isDefault?: boolean
    }) => {
      let bgImagePath = params.existingBgImagePath ?? null
      if (params.bgImageFile) {
        bgImagePath = await uploadPublicMedia(params.bgImageFile, 'cert-templates')
      }
      if (params.isDefault) {
        const clearQuery = supabase.from('certificate_templates').update({ is_default: false })
        const { error: clrErr } = params.id
          ? await clearQuery.neq('id', params.id)
          : await clearQuery.eq('is_default', true)
        if (clrErr) throw clrErr
      }
      const payload = {
        name_ar: params.nameAr.trim(),
        bg_image_path: bgImagePath,
        bg_color: params.bgColor,
        accent_color: params.accentColor,
        layout: params.layout as unknown as Record<string, unknown>,
        is_default: Boolean(params.isDefault),
      }
      if (params.id) {
        const { error } = await supabase.from('certificate_templates').update(payload).eq('id', params.id)
        if (error) throw error
        return
      }
      const { error } = await supabase.from('certificate_templates').insert(payload)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['certificate-templates'] }),
  })
}

export function useDeleteCertificateTemplate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('certificate_templates').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['certificate-templates'] }),
  })
}

export function useCertificatesAdmin() {
  return useQuery({
    queryKey: ['certificates', 'admin'],
    queryFn: async (): Promise<Certificate[]> => {
      const { data, error } = await supabase
        .from('certificates')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

export function useDecideCertificate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      id: string
      status: CertificateStatus
      feePaid?: boolean
      bgColor?: string
      accentColor?: string
      templateId?: string | null
      blockReason?: string
    }) => {
      let tplSnapshot: Record<string, unknown> | undefined
      if (params.templateId) {
        const { data: tplRow } = await supabase
          .from('certificate_templates')
          .select('bg_image_path, bg_color, accent_color, layout')
          .eq('id', params.templateId)
          .limit(1)
          .maybeSingle()
        if (tplRow) tplSnapshot = tplRow as Record<string, unknown>
      }
      const { error } = await supabase
        .from('certificates')
        .update({
          status: params.status,
          ...(params.feePaid !== undefined ? { fee_paid: params.feePaid } : {}),
          ...(params.bgColor ? { template_bg_color: params.bgColor } : {}),
          ...(params.accentColor ? { template_accent_color: params.accentColor } : {}),
          ...(params.templateId !== undefined ? { template_id: params.templateId } : {}),
          ...(tplSnapshot ? { template_snapshot: tplSnapshot as never } : {}),
          ...(params.blockReason !== undefined ? { block_reason: params.blockReason } : {}),
          ...(params.status === 'issued' ? { block_reason: '', issued_at: new Date().toISOString() } : { issued_at: null }),
        })
        .eq('id', params.id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['certificates'] }),
  })
}

export function useBulkIssueCertificates() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: { ids: string[]; bgColor?: string; accentColor?: string; templateId?: string | null }) => {
      if (params.ids.length === 0) return 0
      const { error } = await supabase
        .from('certificates')
        .update({
          status: 'issued',
          fee_paid: true,
          ...(params.bgColor ? { template_bg_color: params.bgColor } : {}),
          ...(params.accentColor ? { template_accent_color: params.accentColor } : {}),
          ...(params.templateId !== undefined ? { template_id: params.templateId } : {}),
          issued_at: new Date().toISOString(),
        })
        .in('id', params.ids)
      if (error) throw error
      return params.ids.length
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['certificates'] }),
  })
}

export function useAdminIssueManualCertificate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      studentId: string
      holderName: string
      titleAr: string
      providerName?: string
      trainingHours?: number | null
      templateId?: string | null
      bgColor?: string
      accentColor?: string
      rightsText?: string
      examId?: string | null
    }) => {
      let matchedTpl: CertificateTemplate | null = null
      if (params.templateId) {
        const { data } = await supabase
          .from('certificate_templates')
          .select('*')
          .eq('id', params.templateId)
          .limit(1)
          .maybeSingle()
        matchedTpl = data
      } else {
        const { data } = await supabase
          .from('certificate_templates')
          .select('*')
          .eq('is_default', true)
          .limit(1)
          .maybeSingle()
        matchedTpl = data
      }

      const templateSnapshot = matchedTpl
        ? {
            bg_image_path: matchedTpl.bg_image_path,
            bg_color: matchedTpl.bg_color,
            accent_color: matchedTpl.accent_color,
            layout: matchedTpl.layout,
          }
        : null

      const { error } = await supabase.from('certificates').insert({
        student_id: params.studentId,
        exam_id: params.examId ?? null,
        title_ar: params.titleAr.trim(),
        holder_name: params.holderName.trim(),
        provider_name: params.providerName?.trim() || 'أكاديمية EPT',
        fee_egp: 0,
        fee_paid: true,
        status: 'issued',
        issued_at: new Date().toISOString(),
        training_hours:
          params.trainingHours && params.trainingHours > 0 ? Math.round(params.trainingHours) : null,
        rights_text:
          params.rightsText?.trim() ||
          'هذه الشهادة صادرة وموثقة من أكاديمية EPT ويمكن التحقق منها عبر رمز QR.',
        template_id: matchedTpl?.id ?? params.templateId ?? null,
        template_bg_color: matchedTpl?.bg_color || params.bgColor || '#0B2C71',
        template_accent_color: matchedTpl?.accent_color || params.accentColor || '#F6BC33',
        template_snapshot: templateSnapshot,
      })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['certificates'] }),
  })
}

export function useAdminUpdateCertificate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      id: string
      holderName?: string
      titleAr?: string
      trainingHours?: number | null
      templateId?: string | null
      refreshSnapshot?: boolean
    }) => {
      const updatePayload: TableUpdate<'certificates'> = {}
      if (params.holderName !== undefined) updatePayload.holder_name = params.holderName.trim()
      if (params.titleAr !== undefined) updatePayload.title_ar = params.titleAr.trim()
      if (params.trainingHours !== undefined) {
        updatePayload.training_hours =
          params.trainingHours && params.trainingHours > 0 ? Math.round(params.trainingHours) : null
      }
      if (params.templateId !== undefined) {
        updatePayload.template_id = params.templateId || null
      }
      if (params.refreshSnapshot && params.templateId) {
        const { data: tplRow } = await supabase
          .from('certificate_templates')
          .select('bg_image_path, bg_color, accent_color, layout')
          .eq('id', params.templateId)
          .limit(1)
          .maybeSingle()
        if (tplRow) {
          updatePayload.template_snapshot = tplRow as Record<string, unknown>
          updatePayload.template_bg_color = tplRow.bg_color
          updatePayload.template_accent_color = tplRow.accent_color
        }
      }

      const { error } = await supabase
        .from('certificates')
        .update(updatePayload)
        .eq('id', params.id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['certificates'] }),
  })
}
