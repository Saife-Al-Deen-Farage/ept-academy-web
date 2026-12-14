import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { uploadReceipt } from '@/lib/storage'
import type { Certificate, CertificateStatus, Exam, ExamAttempt, ExamQuestion, TableInsert } from '@/types/db'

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

export function useRequestCertificate() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      studentId: string
      exam: Exam
      holderName: string
      proofFile?: File | null
    }) => {
      let proofPath: string | null = null
      if (params.proofFile) {
        proofPath = await uploadReceipt(params.proofFile, params.studentId)
      }
      const needsFee = params.exam.certificate_fee_egp > 0
      const autoIssue = !needsFee && !params.exam.external_provider
      const savedBg = typeof window !== 'undefined' ? localStorage.getItem('ept_cert_bg') || '#0B2C71' : '#0B2C71'
      const savedAccent = typeof window !== 'undefined' ? localStorage.getItem('ept_cert_accent') || '#F6BC33' : '#F6BC33'
      const { error } = await supabase.from('certificates').insert({
        student_id: params.studentId,
        exam_id: params.exam.id,
        title_ar: params.exam.certificate_title_ar || params.exam.title_ar,
        holder_name: params.holderName.trim(),
        provider_name: params.exam.external_provider || 'أكاديمية EPT',
        external_proof_path: proofPath,
        fee_egp: params.exam.certificate_fee_egp,
        fee_paid: !needsFee,
        status: autoIssue ? 'issued' : needsFee ? 'pending_fee' : 'pending_review',
        issued_at: autoIssue ? new Date().toISOString() : null,
        template_bg_color: savedBg,
        template_accent_color: savedAccent,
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
    }) => {
      const { error } = await supabase
        .from('certificates')
        .update({
          status: params.status,
          ...(params.feePaid !== undefined ? { fee_paid: params.feePaid } : {}),
          ...(params.bgColor ? { template_bg_color: params.bgColor } : {}),
          ...(params.accentColor ? { template_accent_color: params.accentColor } : {}),
          issued_at: params.status === 'issued' ? new Date().toISOString() : null,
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
    mutationFn: async (params: { ids: string[]; bgColor?: string; accentColor?: string }) => {
      if (params.ids.length === 0) return 0
      const { error } = await supabase
        .from('certificates')
        .update({
          status: 'issued',
          fee_paid: true,
          ...(params.bgColor ? { template_bg_color: params.bgColor } : {}),
          ...(params.accentColor ? { template_accent_color: params.accentColor } : {}),
          issued_at: new Date().toISOString(),
        })
        .in('id', params.ids)
      if (error) throw error
      return params.ids.length
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['certificates'] }),
  })
}
