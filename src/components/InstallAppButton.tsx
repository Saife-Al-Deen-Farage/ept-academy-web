import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Download, ExternalLink, Gift, Smartphone, Users, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { FileInput } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import { useSiteSettings } from '@/features/settings/useSettings'
import { uploadReceipt } from '@/lib/storage'
import { supabase } from '@/lib/supabase'
import { getErrorMessage } from '@/lib/utils'
import type { AppInstallClaim } from '@/types/db'

const APK_DOWNLOAD_URL = '/downloads/ept-academy.apk'

function deriveTestingOptInUrl(playUrl?: string): string | null {
  const raw = (playUrl ?? '').trim()
  if (!raw) return null
  if (raw.includes('/apps/testing/')) return raw
  try {
    const parsed = new URL(raw)
    const pkgId = parsed.searchParams.get('id')?.trim()
    if (pkgId) return `https://play.google.com/apps/testing/${encodeURIComponent(pkgId)}`
  } catch {
    // ignore malformed URL
  }
  return null
}

export function InstallAppButton({
  variant = 'gold',
  size = 'sm',
  label = 'تحميل التطبيق',
  className = '',
}: {
  variant?: 'primary' | 'gold' | 'outline' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
  label?: string
  className?: string
}) {
  const { user } = useAuth()
  const { data: site } = useSiteSettings()
  const queryClient = useQueryClient()
  const [installed, setInstalled] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [claimErr, setClaimErr] = useState('')
  const [claimDone, setClaimDone] = useState(false)

  const { data: myClaim = null } = useQuery({
    queryKey: ['app-install-claim', user?.id],
    enabled: Boolean(user?.id),
    queryFn: async (): Promise<AppInstallClaim | null> => {
      if (!user?.id) return null
      const { data } = await supabase
        .from('app_install_claims')
        .select('*')
        .eq('student_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      return (data as AppInstallClaim | null) ?? null
    },
  })

  const submitClaim = useMutation({
    mutationFn: async (file: File) => {
      if (!user?.id) throw new Error('يرجى تسجيل الدخول أولاً')
      const path = await uploadReceipt(file, user.id)
      const { error } = await supabase.from('app_install_claims').insert({
        student_id: user.id,
        screenshot_path: path,
      })
      if (error) throw error
    },
    onSuccess: () => {
      setProofFile(null)
      setClaimErr('')
      setClaimDone(true)
      queryClient.invalidateQueries({ queryKey: ['app-install-claim'] })
    },
    onError: (err) => setClaimErr(getErrorMessage(err, 'تعذر إرسال لقطة الشاشة')),
  })

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setInstalled(true)
    }
  }, [])

  const testingOptInUrl = deriveTestingOptInUrl(site?.google_play_url)

  function triggerApkDownload() {
    const a = document.createElement('a')
    a.href = APK_DOWNLOAD_URL
    a.download = 'EPT-Academy.apk'
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  return (
    <>
      <Button type="button" variant={variant} size={size} onClick={() => setHelpOpen(true)} className={className}>
        <Download className="h-4 w-4" />
        <span>{installed ? 'تطبيق الأكاديمية' : label}</span>
      </Button>

      {helpOpen && (
        <div
          onClick={() => setHelpOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-3xl border border-navy-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-navy-950">
                <Smartphone className="h-5 w-5 text-gold-600" />
                <h3 className="text-base font-extrabold">تحميل تطبيق أكاديمية EPT</h3>
              </div>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="rounded-lg p-1 text-navy-500 hover:bg-navy-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Option 1: Direct APK Download */}
            <div className="space-y-2 rounded-2xl border border-navy-100 bg-navy-50/50 p-4">
              <p className="text-sm font-bold text-navy-950">الخيار 1: التحميل المباشر من الموقع (APK)</p>
              <p className="text-xs text-navy-600">
                حمّل وثبّت التطبيق مباشرة على هاتفك الأندرويد بدون متجر (لا يمنح نقاط السحب).
              </p>
              <Button type="button" size="sm" variant="outline" onClick={triggerApkDownload}>
                <Download className="h-4 w-4" />
                تحميل مباشر من الموقع (APK)
              </Button>
            </div>

            {/* Option 2: Google Play + 50 Points for Cloud AI Draw */}
            <div className="space-y-3 rounded-2xl border-2 border-gold-400 bg-gold-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-sm font-extrabold text-navy-950">
                  <Gift className="h-4 w-4 text-gold-600" />
                  الخيار 2: التحميل من Google Play (+50 نقطة)
                </p>
                <span className="rounded-full bg-gold-400 px-2.5 py-0.5 text-[11px] font-black text-navy-950">
                  يزيد فرصتك في سحب Cloud AI
                </span>
              </div>
              <p className="text-xs leading-relaxed text-navy-800">
                عند تحميلك التطبيق من متجر Google Play وإرسال لقطة شاشة للتثبيت، تحصل على <strong>50 نقطة</strong>{' '}
                تضاف لرصيدك وتضاعف فرصتك في الفوز في السحب على حساب <strong>Cloud AI</strong>.
              </p>

              <p className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-900">
                تنبيه: لو مثبّت الـ APK من الموقع امسحه الأول، واستخدم نفس إيميل Gmail في الخطوات التلاتة.
              </p>

              <div className="flex flex-col gap-2">
                {site?.google_group_url && (
                  <a
                    href={site.google_group_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-navy-900 px-3 py-2 text-xs font-bold text-white hover:bg-navy-800"
                  >
                    <Users className="h-3.5 w-3.5 text-gold-400" />
                    1. انضم لجروب المختبرين (Google Group)
                  </a>
                )}
                {testingOptInUrl && (
                  <a
                    href={testingOptInUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-extrabold text-white shadow-xs hover:bg-indigo-500"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    2. فعّل حسابك كمختبِر (اضغط Become a tester)
                  </a>
                )}
                {site?.google_play_url ? (
                  <a
                    href={site.google_play_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {testingOptInUrl ? '3. حمّل التطبيق من Google Play' : '2. فتح متجر Google Play وتحميل التطبيق'}
                  </a>
                ) : (
                  <span className="inline-flex items-center rounded-xl border border-navy-200 bg-white px-3 py-2 text-[11px] font-semibold text-navy-600">
                    رابط Google Play قيد التفعيل من الإدارة
                  </span>
                )}
              </div>

              {user ? (
                myClaim?.status === 'approved' ? (
                  <div className="flex items-center gap-2 rounded-xl bg-emerald-100 p-3 text-xs font-bold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    تم اعتماد تثبيت Google Play وإضافة +{myClaim.points_awarded} نقطة لفرصتك في السحب ✓
                  </div>
                ) : myClaim?.status === 'pending' ? (
                  <div className="rounded-xl bg-amber-100 p-3 text-xs font-bold text-amber-900">
                    تم استلام لقطة الشاشة وجاري مراجعتها من الأدمن لإضافة الـ 50 نقطة.
                  </div>
                ) : (
                  <div className="space-y-2 border-t border-gold-300/60 pt-3">
                    {myClaim?.status === 'rejected' && (
                      <p className="text-xs font-bold text-rose-700">
                        تم رفض الطلب السابق: {myClaim.decision_reason || 'يرجى رفع صورة واضحة للتثبيت من Google Play'}
                      </p>
                    )}
                    <FileInput
                      label="4. ارفع لقطة شاشة تثبت تثبيت التطبيق من Google Play"
                      accept="image/*"
                      file={proofFile}
                      onChange={setProofFile}
                    />
                    {claimErr && <p className="text-xs text-rose-600">{claimErr}</p>}
                    {claimDone && (
                      <p className="text-xs font-bold text-emerald-700">تم إرسال الصورة بنجاح للمراجعة ✓</p>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="gold"
                      disabled={!proofFile}
                      loading={submitClaim.isPending}
                      onClick={() => proofFile && submitClaim.mutate(proofFile)}
                    >
                      إرسال للمراجعة والحصول على +50 نقطة
                    </Button>
                  </div>
                )
              ) : (
                <p className="text-[11px] font-semibold text-navy-700">
                  سجّل الدخول بحسابك لتتمكن من رفع لقطة الشاشة والحصول على الـ 50 نقطة.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
