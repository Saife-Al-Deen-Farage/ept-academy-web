import { createContext, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import { uploadAvatar } from '@/lib/storage'
import { checkPermission, hasAnyPermission, type PermissionAction, type PermissionSection } from './permissions'
import type { EducationStage, Occupation, Profile } from '@/types/db'

export interface SignUpParams {
  email: string
  password: string
  fullName: string
  phone: string
  occupation: Occupation
  institutionName: string
  educationStage: EducationStage | null
  gradeLevel: number | null
  birthDate: string | null
  termsAccepted: boolean
  avatarFile: File | null
  referralCode?: string
}

export interface SignUpResult {
  /** false when Supabase requires email confirmation before the first sign in. */
  hasSession: boolean
  avatarUploaded: boolean
}

export interface AuthContextValue {
  session: Session | null
  user: User | null
  profile: Profile | null
  isLoading: boolean
  isAdmin: boolean
  isStaff: boolean
  hasPermission: (section: PermissionSection, action: PermissionAction) => boolean
  signIn: (email: string, password: string) => Promise<void>
  signInWithOAuth: (provider: 'google' | 'facebook' | 'apple') => Promise<void>
  signUp: (params: SignUpParams) => Promise<SignUpResult>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState<Session | null>(null)
  const [authReady, setAuthReady] = useState(false)

  useEffect(() => {
    supabase.auth
      .getSession()
      .then(({ data }) => {
        setSession(data.session)
        setAuthReady(true)
      })
      .catch(() => setAuthReady(true))

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setAuthReady(true)
    })

    return () => subscription.unsubscribe()
  }, [])

  const userId = session?.user?.id

  const profileQuery = useQuery({
    queryKey: ['profile', userId],
    enabled: Boolean(userId),
    queryFn: async (): Promise<Profile | null> => {
      if (!userId) return null
      const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
      if (error) throw error
      return data
    },
  })

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw error
  }, [])

  const signInWithOAuth = useCallback(async (provider: 'google' | 'facebook' | 'apple') => {
    const { error } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/student/courses` },
    })
    if (error) throw error
  }, [])

  const signUp = useCallback(async (params: SignUpParams): Promise<SignUpResult> => {
    const { data, error } = await supabase.auth.signUp({
      email: params.email.trim(),
      password: params.password,
      options: {
        data: {
          full_name: params.fullName.trim(),
          phone: params.phone.trim(),
          occupation: params.occupation,
          institution_name: params.institutionName.trim(),
          education_stage: params.educationStage ?? '',
          grade_level: params.gradeLevel ? String(params.gradeLevel) : '',
          birth_date: params.birthDate ?? '',
          terms_accepted: params.termsAccepted ? 'true' : 'false',
          referral_code: params.referralCode?.trim().toUpperCase() ?? '',
        },
      },
    })
    if (error) throw error

    const newUserId = data.user?.id
    const hasSession = Boolean(data.session)
    let avatarUploaded = false

    if (hasSession && newUserId) {
      let avatarPath: string | null = null
      if (params.avatarFile) {
        try {
          avatarPath = await uploadAvatar(params.avatarFile, newUserId)
          avatarUploaded = true
        } catch {
          avatarUploaded = false
        }
      }
      const { error: profErr } = await supabase
        .from('profiles')
        .update({
          name_confirmed: true,
          ...(avatarPath ? { avatar_path: avatarPath } : {}),
        })
        .eq('id', newUserId)
      if (!profErr) {
        await queryClient.invalidateQueries({ queryKey: ['profile', newUserId] })
      }
    }

    return { hasSession, avatarUploaded }
  }, [queryClient])

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    queryClient.clear()
  }, [queryClient])

  const refreshProfile = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: ['profile'] })
  }, [queryClient])

  const profile = profileQuery.data ?? null

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      isLoading: !authReady || (Boolean(userId) && profileQuery.isLoading),
      isAdmin: profile?.role === 'admin',
      isStaff: profile?.role === 'admin' || profile?.role === 'instructor' || hasAnyPermission(profile),
      hasPermission: (section, action) => checkPermission(profile, section, action),
      signIn,
      signInWithOAuth,
      signUp,
      signOut,
      refreshProfile,
    }),
    [session, profile, authReady, userId, profileQuery.isLoading, signIn, signInWithOAuth, signUp, signOut, refreshProfile]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
