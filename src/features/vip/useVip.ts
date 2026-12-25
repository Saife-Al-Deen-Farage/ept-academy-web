import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { uploadReceipt } from '@/lib/storage'
import type { PaymentMethod, VipPlan, VipSubscription } from '@/types/db'

export function useVipPlans(includeInactive = false) {
  return useQuery({
    queryKey: ['vip-plans', { includeInactive }],
    queryFn: async (): Promise<VipPlan[]> => {
      let query = supabase.from('vip_plans').select('*').order('price_egp', { ascending: true })
      if (!includeInactive) query = query.eq('is_active', true)
      const { data, error } = await query
      if (error) throw error
      return data
    },
  })
}

export function useSaveVipPlan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      id?: string
      titleAr: string
      descriptionAr: string
      priceEgp: number
      durationDays: number
      certDiscountPercent: number
      isActive: boolean
    }) => {
      const payload = {
        title_ar: params.titleAr.trim(),
        description_ar: params.descriptionAr.trim(),
        price_egp: params.priceEgp,
        duration_days: params.durationDays,
        cert_discount_percent: params.certDiscountPercent,
        is_active: params.isActive,
      }
      if (params.id) {
        const { error } = await supabase.from('vip_plans').update(payload).eq('id', params.id)
        if (error) throw error
        return
      }
      const { error } = await supabase.from('vip_plans').insert(payload)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['vip-plans'] }),
  })
}

export function useDeleteVipPlan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('vip_plans').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['vip-plans'] }),
  })
}

export function useMyVipSubscriptions(studentId: string | undefined) {
  return useQuery({
    queryKey: ['vip-subs', 'mine', studentId],
    enabled: Boolean(studentId),
    queryFn: async (): Promise<VipSubscription[]> => {
      if (!studentId) return []
      const { data, error } = await supabase
        .from('vip_subscriptions')
        .select('*')
        .eq('student_id', studentId)
        .order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

export function useSubscribeVipPlan() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      planId: string
      studentId: string
      amountEgp: number
      method: PaymentMethod
      senderNumber: string
      receiptFile: File
    }) => {
      const receiptPath = await uploadReceipt(params.receiptFile, params.studentId)
      const { error } = await supabase.from('vip_subscriptions').insert({
        plan_id: params.planId,
        student_id: params.studentId,
        amount_egp: params.amountEgp,
        method: params.method,
        sender_number: params.senderNumber.trim(),
        receipt_path: receiptPath,
        status: 'pending',
      })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['vip-subs'] }),
  })
}

export type VipSubAdminRow = VipSubscription & {
  profiles: { full_name: string; phone: string } | null
  vip_plans: { title_ar: string; duration_days: number } | null
}

export function useVipSubsAdmin(enabled: boolean) {
  return useQuery({
    queryKey: ['vip-subs', 'admin'],
    enabled,
    queryFn: async (): Promise<VipSubAdminRow[]> => {
      const { data, error } = await supabase
        .from('vip_subscriptions')
        .select('*, profiles!vip_subscriptions_student_id_fkey(full_name, phone), vip_plans(title_ar, duration_days)')
        .order('created_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as unknown as VipSubAdminRow[]
    },
  })
}

export function useDecideVipSub() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      id: string
      status: 'approved' | 'rejected'
      durationDays: number
      decidedBy: string
    }) => {
      const now = new Date()
      const endsAt = new Date(now.getTime() + params.durationDays * 86400000)
      const { error } = await supabase
        .from('vip_subscriptions')
        .update({
          status: params.status,
          starts_at: params.status === 'approved' ? now.toISOString() : null,
          ends_at: params.status === 'approved' ? endsAt.toISOString() : null,
          decided_by: params.decidedBy,
          decided_at: now.toISOString(),
        })
        .eq('id', params.id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['vip-subs'] }),
  })
}
