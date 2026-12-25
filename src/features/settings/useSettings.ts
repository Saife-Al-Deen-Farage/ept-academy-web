import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import type { BankTransferSettings, SiteSettings } from '@/types/db'

export const emptyBankSettings: BankTransferSettings = {
  academy_name: '',
  academy_phone: '',
  bank_name: '',
  account_name: '',
  account_number: '',
  iban: '',
  instapay: '',
  vodafone_cash: '',
}

export const emptySiteSettings: SiteSettings = {
  academy_name: 'أكاديمية EPT',
  tagline: '',
  tagline_en: '',
  phone: '',
  whatsapp_support: '',
  email: '',
  address: '',
  google_group_url: '',
  google_play_url: '',
  special_event_title: 'عرض الإجازة المكثف — التصميم والذكاء الاصطناعي والبيزنس',
  special_event_subtitle: 'اشترك في الحدث الخاص فقط لتحصل على اشتراك ChatGPT لمدة شهر + تفعيل Canva Pro على إيميلك + سحب Cloud AI لـ 3 فائزين (هذه المزايا حصرية للحدث الخاص فقط ولا تشملها أي امتحانات أخرى).',
  special_event_url: '/courses/98e31344-753e-46bc-a902-b1b31d0aad31',
  promo_video_url: 'https://youtu.be/z2YpIKxuM5w',
  promo_video_enabled: true,
  social_links: [],
}

async function readSetting<T extends object>(key: string, fallback: T): Promise<T> {
  const { data, error } = await supabase.from('settings').select('value').eq('key', key).maybeSingle()
  if (error) throw error
  if (!data?.value) return fallback
  return { ...fallback, ...(data.value as Partial<T>) }
}

export function useBankSettings() {
  return useQuery({
    queryKey: ['settings', 'bank_transfer'],
    queryFn: () => readSetting('bank_transfer', emptyBankSettings),
  })
}

export function useSiteSettings() {
  return useQuery({
    queryKey: ['settings', 'site'],
    queryFn: async () => {
      const value = await readSetting('site', emptySiteSettings)
      return {
        ...value,
        social_links: Array.isArray(value.social_links) ? value.social_links : [],
      }
    },
    staleTime: 5 * 60_000,
  })
}

export type SiteThemeId = 'classic' | 'dark_tech' | 'festive' | 'executive' | 'obsidian_gold'

export interface ThemeSettings {
  id: SiteThemeId
  banner_text: string
}

export const defaultThemeSettings: ThemeSettings = {
  id: 'classic',
  banner_text: '',
}

export function useThemeSettings() {
  return useQuery({
    queryKey: ['settings', 'theme'],
    queryFn: () => readSetting('theme', defaultThemeSettings),
    staleTime: 60_000,
  })
}

export interface MemberCounterSettings {
  enabled: boolean
  mode: 'real' | 'with_base'
  scope: 'total' | 'students' | 'instructors'
  base_offset: number
  label_ar: string
}

export interface PublicMemberCounts {
  students_count: number
  instructors_count: number
  total_count: number
}

export function useMemberCounterSettings() {
  return useQuery({
    queryKey: ['settings', 'member_counter'],
    queryFn: async (): Promise<MemberCounterSettings> => {
      const { data, error } = await supabase
        .from('settings')
        .select('value')
        .eq('key', 'member_counter')
        .maybeSingle()
      if (error) throw error
      const v = (data?.value ?? {}) as Partial<MemberCounterSettings>
      return {
        enabled: v.enabled ?? true,
        mode: v.mode === 'with_base' ? 'with_base' : 'real',
        scope: v.scope === 'students' || v.scope === 'instructors' ? v.scope : 'total',
        base_offset: Number(v.base_offset) || 0,
        label_ar: v.label_ar || 'طالب ومستخدم مسجل بالأكاديمية',
      }
    },
  })
}

export function usePublicMemberCounts() {
  return useQuery({
    queryKey: ['public-member-counts'],
    refetchInterval: 30000,
    queryFn: async (): Promise<PublicMemberCounts> => {
      const { data, error } = await (supabase as unknown as { rpc: (fn: string) => Promise<{ data: any; error: any }> }).rpc('get_public_member_counts')
      if (error) throw error
      const row = Array.isArray(data) ? data[0] : data
      return {
        students_count: Number(row?.students_count) || 0,
        instructors_count: Number(row?.instructors_count) || 0,
        total_count: Number(row?.total_count) || 0,
      }
    },
  })
}

/** Admin only (enforced by RLS). */
export function useSaveSetting() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      key: 'bank_transfer' | 'site' | 'theme' | 'member_counter'
      value: BankTransferSettings | SiteSettings | ThemeSettings | MemberCounterSettings
    }) => {
      const { error } = await supabase
        .from('settings')
        .upsert({ key: params.key, value: params.value as unknown as Record<string, unknown> })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['settings'] }),
  })
}
