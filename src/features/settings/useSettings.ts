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

/** Admin only (enforced by RLS). */
export function useSaveSetting() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (params: {
      key: 'bank_transfer' | 'site' | 'theme'
      value: BankTransferSettings | SiteSettings | ThemeSettings
    }) => {
      const { error } = await supabase
        .from('settings')
        .upsert({ key: params.key, value: params.value as unknown as Record<string, unknown> })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['settings'] }),
  })
}
