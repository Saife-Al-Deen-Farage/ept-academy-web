import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { PromoCode, PromoTarget, TableInsert } from '@/types/db'

export function calculateDiscount(basePrice: number, promo: PromoCode | null): number {
  if (!promo || basePrice <= 0) return 0
  if (promo.discount_type === 'percent') {
    return Math.min(basePrice, Math.round((basePrice * promo.discount_value) / 100))
  }
  return Math.min(basePrice, promo.discount_value)
}

export async function lookupPromoCode(
  rawCode: string,
  target: PromoTarget,
  courseId?: string | null,
): Promise<PromoCode> {
  const code = rawCode.trim().toUpperCase()
  if (!code) throw new Error('أدخل كود الخصم')

  const { data, error } = await supabase
    .from('promo_codes')
    .select('*')
    .eq('code', code)
    .eq('is_active', true)
    .maybeSingle()

  if (error) throw error
  if (!data) throw new Error('كود الخصم غير صحيح أو منتهي')
  if (data.expires_at && new Date(data.expires_at).getTime() <= Date.now()) {
    throw new Error('انتهت صلاحية كود الخصم')
  }
  if (data.max_uses && data.uses_count >= data.max_uses) {
    throw new Error('تم استهلاك الحد الأقصى لهذا الكود')
  }
  if (data.applies_to !== 'all' && data.applies_to !== target) {
    throw new Error('هذا الكود غير مخصص لهذا القسم')
  }
  if (data.target_course_id) {
    if (target !== 'course' || !courseId || data.target_course_id !== courseId) {
      throw new Error('هذا الكود مخصص لحدث/دورة محددة فقط ولا يسري على هذه الدورة')
    }
  }
  return data
}

export function usePromoCodesAdmin() {
  return useQuery({
    queryKey: ['promo-codes', 'admin'],
    queryFn: async (): Promise<PromoCode[]> => {
      const { data, error } = await supabase
        .from('promo_codes')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw error
      return data
    },
  })
}

export function useSavePromoCode() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (payload: TableInsert<'promo_codes'> & { id?: string }) => {
      const { id, ...values } = payload
      const normalized = { ...values, code: values.code.trim().toUpperCase() }
      if (id) {
        const { error } = await supabase.from('promo_codes').update(normalized).eq('id', id)
        if (error) throw error
        return
      }
      const { error } = await supabase.from('promo_codes').insert(normalized)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['promo-codes'] }),
  })
}

export function useDeletePromoCode() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('promo_codes').delete().eq('id', id)
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['promo-codes'] }),
  })
}
