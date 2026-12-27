import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { uploadReceipt } from '@/lib/storage'
import type { Course, Payment, PaymentMethod, Profile, ScholarshipEnrollment, ScholarshipProgram } from '@/types/db'

export type PaymentWithDetails = Payment & {
  courses: Pick<Course, 'id' | 'title_ar' | 'price_egp'> | null
  certificates?: { id: string; title_ar: string } | null
  scholarship_enrollments:
    | (Pick<ScholarshipEnrollment, 'id' | 'installments_count' | 'total_price_egp'> & {
        scholarship_programs: Pick<ScholarshipProgram, 'id' | 'title_ar'> | null
      })
    | null
  profiles?: Pick<Profile, 'id' | 'full_name' | 'phone'> | null
}

const paymentSelect =
  '*, courses(id, title_ar, price_egp), certificates(id, title_ar), scholarship_enrollments(id, installments_count, total_price_egp, scholarship_programs(id, title_ar))'

/** Human readable title of what a payment is for. */
export function paymentItemTitle(payment: PaymentWithDetails): string {
  if (payment.purpose === 'certificate') {
    return payment.certificates?.title_ar ? `رسوم شهادة: ${payment.certificates.title_ar}` : 'رسوم شهادة معتمدة'
  }
  if (payment.purpose === 'scholarship') {
    const title = payment.scholarship_enrollments?.scholarship_programs?.title_ar ?? 'المنحة الشاملة'
    return payment.installment_number ? `${title} — قسط ${payment.installment_number}` : title
  }
  return payment.courses?.title_ar ?? '—'
}

export function coursePaymentSummary(
  payments: PaymentWithDetails[],
  courseId: string,
  coursePriceEgp: number,
  enrollmentDiscountEgp = 0,
) {
  const approvedForCourse = payments.filter(
    (p) => p.purpose === 'course' && p.course_id === courseId && p.status === 'approved',
  )
  const pendingForCourse = payments.filter(
    (p) => p.purpose === 'course' && p.course_id === courseId && p.status === 'pending',
  )
  const paidCash = approvedForCourse.reduce((s, p) => s + (Number(p.amount_egp) || 0), 0)
  const approvedDiscount = approvedForCourse.reduce((s, p) => s + (Number(p.discount_egp) || 0), 0)
  const pendingCash = pendingForCourse.reduce((s, p) => s + (Number(p.amount_egp) || 0), 0)
  const pendingDiscount = pendingForCourse.reduce((s, p) => s + (Number(p.discount_egp) || 0), 0)
  const baseEnrollmentDiscount = Math.max(0, Number(enrollmentDiscountEgp) || 0)
  const effectiveDiscount = Math.min(coursePriceEgp, Math.max(baseEnrollmentDiscount, approvedDiscount))
  const effectiveDiscountWithPending = Math.min(
    coursePriceEgp,
    Math.max(baseEnrollmentDiscount, approvedDiscount + pendingDiscount),
  )
  const netCoursePrice = Math.max(0, coursePriceEgp - effectiveDiscountWithPending)
  const coveredTotal = paidCash + effectiveDiscount
  const pendingCoveredTotal = pendingCash + Math.max(0, effectiveDiscountWithPending - effectiveDiscount)
  const remaining = Math.max(0, coursePriceEgp - coveredTotal)
  const remainingAfterPending = Math.max(0, coursePriceEgp - effectiveDiscountWithPending - paidCash - pendingCash)
  const hasPending = pendingForCourse.length > 0
  const hasAppliedPaymentDiscount = approvedDiscount > 0 || pendingDiscount > 0
  const latestRejected =
    payments.find((p) => p.purpose === 'course' && p.course_id === courseId && p.status === 'rejected') ?? null
  return {
    paidCash,
    approvedDiscount,
    effectiveDiscount,
    effectiveDiscountWithPending,
    netCoursePrice,
    coveredTotal,
    remaining,
    pendingCash,
    pendingDiscount,
    pendingCoveredTotal,
    remainingAfterPending,
    hasPending,
    hasAppliedPaymentDiscount,
    latestRejected,
  }
}

export function useMyPayments(studentId: string | undefined) {
  return useQuery({
    queryKey: ['payments', 'mine', studentId],
    enabled: Boolean(studentId),
    queryFn: async (): Promise<PaymentWithDetails[]> => {
      if (!studentId) return []
      const { data, error } = await supabase
        .from('payments')
        .select(paymentSelect)
        .eq('student_id', studentId)
        .order('submitted_at', { ascending: false })
      if (error) throw error
      return data as unknown as PaymentWithDetails[]
    },
  })
}

export function usePendingPayments(enabled = true) {
  return useQuery({
    queryKey: ['payments', 'pending'],
    enabled,
    queryFn: async (): Promise<PaymentWithDetails[]> => {
      const { data, error } = await supabase
        .from('payments')
        .select(`${paymentSelect}, profiles!payments_student_id_fkey(id, full_name, phone)`)
        .eq('status', 'pending')
        .order('submitted_at', { ascending: true })
      if (error) throw error
      return data as unknown as PaymentWithDetails[]
    },
  })
}

export interface SubmitPaymentParams {
  studentId: string
  target:
    | { purpose: 'course'; courseId: string }
    | { purpose: 'scholarship'; scholarshipEnrollmentId: string; installmentNumber: number }
  amountEgp: number
  method: PaymentMethod
  senderNumber: string
  transferredAt: string | null
  receiptFile: File
  note?: string
  promoCodeId?: string | null
  discountEgp?: number
}

export function useSubmitPayment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: SubmitPaymentParams) => {
      if (params.target.purpose === 'course') {
        const { data: existingPending } = await supabase
          .from('payments')
          .select('id')
          .eq('student_id', params.studentId)
          .eq('purpose', 'course')
          .eq('course_id', params.target.courseId)
          .eq('amount_egp', params.amountEgp)
          .eq('status', 'pending')
          .limit(1)
        if (existingPending && existingPending.length > 0) {
          throw new Error('تم إرسال هذا الإيصال بالفعل وهو قيد مراجعة الإدارة الآن — لا حاجة لإرساله مرة أخرى.')
        }
      }
      const receiptPath = await uploadReceipt(params.receiptFile, params.studentId)
      const target =
        params.target.purpose === 'course'
          ? { purpose: 'course' as const, course_id: params.target.courseId }
          : {
              purpose: 'scholarship' as const,
              scholarship_enrollment_id: params.target.scholarshipEnrollmentId,
              installment_number: params.target.installmentNumber,
            }

      const { error } = await supabase.from('payments').insert({
        student_id: params.studentId,
        ...target,
        amount_egp: params.amountEgp,
        method: params.method,
        sender_number: params.senderNumber.trim(),
        transferred_at: params.transferredAt,
        receipt_path: receiptPath,
        note: params.note?.trim() || null,
        promo_code_id: params.promoCodeId ?? null,
        discount_egp: params.discountEgp ?? 0,
      })
      if (error) {
        if (error.code === '23505') throw new Error('تم إرسال إيصال لهذا القسط بالفعل وهو قيد المراجعة أو مقبول')
        throw error
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] })
      queryClient.invalidateQueries({ queryKey: ['scholarship-enrollments'] })
      queryClient.invalidateQueries({ queryKey: ['admin-counts'] })
    },
  })
}

export function useDecidePayment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      id: string
      status: 'approved' | 'rejected'
      decidedBy: string
      reason?: string
    }) => {
      const { data, error } = await supabase
        .from('payments')
        .update({
          status: params.status,
          decided_by: params.decidedBy,
          decided_at: new Date().toISOString(),
          decision_reason: params.reason?.trim() || null,
        })
        .eq('id', params.id)
        .select('purpose, certificate_id')
        .single()
      if (error) throw error

      if (data?.certificate_id) {
        const { error: certErr } = await supabase
          .from('certificates')
          .update(
            params.status === 'approved'
              ? { status: 'issued', fee_paid: true, issued_at: new Date().toISOString() }
              : { status: 'pending_fee' },
          )
          .eq('id', data.certificate_id)
        if (certErr) throw certErr
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payments'] })
      queryClient.invalidateQueries({ queryKey: ['scholarship-enrollments'] })
      queryClient.invalidateQueries({ queryKey: ['certificates'] })
      queryClient.invalidateQueries({ queryKey: ['revenue'] })
      queryClient.invalidateQueries({ queryKey: ['admin-counts'] })
    },
  })
}
