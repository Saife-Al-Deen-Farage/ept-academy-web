import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  KeyRound,
  Lock,
  Maximize2,
  Mic,
  Presentation as PresentationIcon,
  RefreshCw,
  Settings,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { Pill } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import { useCourses } from '@/features/courses/useCourses'
import {
  PRESENTATION_ACCESS_MODE_LABELS,
  checkPresentationAccessRpc,
  requestPresentationAccessRpc,
  usePresentationBySlug,
  usePresentations,
  type PresentationAccessResult,
} from '@/features/presentations/usePresentations'
import { getErrorMessage } from '@/lib/utils'
import type { PresentationItem } from '@/types/db'

function writeGrantSession(slug: string, allowDownload: boolean, isAdmin: boolean) {
  try {
    sessionStorage.setItem(
      `ept_pres_grant_${slug}`,
      JSON.stringify({ granted: true, allowDownload, isAdmin, ts: Date.now() }),
    )
  } catch {
    // ignore storage failures
  }
}

export function PresentationViewerPage() {
  const { slug } = useParams<{ slug?: string }>()
  if (!slug) return <PresentationsCatalogView />
  return <SinglePresentationView slug={slug} />
}

function PresentationsCatalogView() {
  const { isAdmin } = useAuth()
  const { data: presentations = [], isLoading } = usePresentations(isAdmin)
  const { data: courses = [] } = useCourses(true)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-950">العروض التقديمية والمذكرات التفاعلية</h1>
          <p className="mt-1 text-sm text-navy-600">
            عروض تقديمية تفاعلية ومذكرات دراسية مرتبطة بفعاليات ودورات <span dir="ltr">EPT Academy</span>.
          </p>
        </div>
        {isAdmin && (
          <ButtonLink to="/admin/presentations" variant="gold" size="sm">
            <Settings className="h-4 w-4" />
            إدارة الصلاحيات والطلبات
          </ButtonLink>
        )}
      </div>

      {isLoading ? (
        <p className="text-sm text-navy-500">جاري تحميل العروض التقديمية...</p>
      ) : presentations.length === 0 ? (
        <EmptyState
          title="لا توجد عروض تقديمية منشورة حالياً"
          description="ستظهر العروض والمذكرات التفاعلية هنا عند إتاحتها للفعاليات والدورات."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {presentations.map((pres) => {
            const meta = PRESENTATION_ACCESS_MODE_LABELS[pres.access_mode]
            const linkedCourse = pres.course_id ? courses.find((c) => c.id === pres.course_id) : null
            return (
              <Card key={pres.id} className="flex flex-col justify-between gap-4 border-navy-200/80">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Pill tone={meta.tone}>{meta.short}</Pill>
                    {pres.session_label && (
                      <span className="text-xs font-bold text-navy-500">{pres.session_label}</span>
                    )}
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-navy-950">{pres.title_ar}</h2>
                    {pres.subtitle_ar && (
                      <p className="mt-1 text-sm leading-relaxed text-navy-600">{pres.subtitle_ar}</p>
                    )}
                  </div>
                  {linkedCourse && (
                    <Link
                      to={`/courses/${linkedCourse.id}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-navy-50 px-3 py-1.5 text-xs font-bold text-navy-800 hover:bg-navy-100"
                    >
                      <PresentationIcon className="h-3.5 w-3.5 text-gold-600" />
                      مرتبط بـ: {linkedCourse.title_ar}
                    </Link>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-navy-100 pt-3">
                  <span className="text-xs font-semibold text-navy-500">
                    {pres.items.length} ملفات تفاعلية
                  </span>
                  <ButtonLink to={`/presentations/${pres.slug}`} variant="primary" size="sm">
                    <Lock className="h-3.5 w-3.5 text-gold-400" />
                    فتح العرض
                  </ButtonLink>
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

function SinglePresentationView({ slug }: { slug: string }) {
  const { user, profile, isAdmin, isLoading: authLoading } = useAuth()
  const { data: pres, isLoading: presLoading } = usePresentationBySlug(slug)
  const { data: courses = [] } = useCourses(true)

  const emailStorageKey = `ept_pres_email_${slug}`
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [access, setAccess] = useState<PresentationAccessResult | null>(null)
  const [checking, setChecking] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [feedbackErr, setFeedbackErr] = useState('')
  const [copiedLink, setCopiedLink] = useState(false)

  const [activeKey, setActiveKey] = useState<string>('')
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const viewerWrapRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    try {
      const savedEmail = localStorage.getItem(emailStorageKey) || ''
      setEmail((v) => v || user?.email || savedEmail)
    } catch {
      if (user?.email) setEmail((v) => v || user.email || '')
    }
    if (profile?.full_name) {
      setFullName((v) => v || profile.full_name || '')
    }
  }, [emailStorageKey, user?.email, profile?.full_name])

  useEffect(() => {
    if (pres && pres.items.length > 0 && !activeKey) {
      setActiveKey(pres.items[0].key)
    }
  }, [pres, activeKey])

  const runAccessCheck = useCallback(
    async (explicitEmail?: string) => {
      if (!pres) return
      setChecking(true)
      setFeedbackErr('')
      try {
        let emailToUse = explicitEmail ?? email
        if (!emailToUse) {
          try {
            emailToUse = user?.email || localStorage.getItem(emailStorageKey) || ''
          } catch {
            emailToUse = user?.email || ''
          }
        }
        const res = await checkPresentationAccessRpc(pres.id, emailToUse || null)
        setAccess(res)
        if (res.granted) {
          writeGrantSession(pres.slug, Boolean(res.allow_download || res.is_admin || isAdmin), Boolean(res.is_admin || isAdmin))
        }
      } catch (err) {
        setFeedbackErr(getErrorMessage(err, 'تعذر التحقق من صلاحية الدخول للعرض'))
      } finally {
        setChecking(false)
      }
    },
    [pres, email, user?.email, emailStorageKey, isAdmin],
  )

  useEffect(() => {
    if (authLoading || !pres) return
    void runAccessCheck()
  }, [authLoading, pres?.id, isAdmin, user?.id])

  const activeItem: PresentationItem | null = useMemo(() => {
    if (!pres || pres.items.length === 0) return null
    return pres.items.find((it) => it.key === activeKey) ?? pres.items[0]
  }, [pres, activeKey])

  const linkedCourse = pres?.course_id ? courses.find((c) => c.id === pres.course_id) : null
  const canDownload = Boolean(isAdmin || access?.is_admin || access?.allow_download)

  const iframeSrc = useMemo(() => {
    if (!activeItem) return ''
    const params = new URLSearchParams({ embed: '1' })
    if (!canDownload) params.set('nodownload', '1')
    return `${activeItem.path}?${params.toString()}`
  }, [activeItem, canDownload])

  async function handleUnlockSubmit(e: FormEvent) {
    e.preventDefault()
    if (!pres) return
    setSubmitting(true)
    setFeedbackErr('')
    try {
      const normalizedEmail = email.trim().toLowerCase()
      const res = await requestPresentationAccessRpc({
        presentationId: pres.id,
        email: normalizedEmail,
        fullName: fullName.trim(),
        password,
      })
      if (normalizedEmail) {
        try {
          localStorage.setItem(emailStorageKey, normalizedEmail)
        } catch {
          // ignore
        }
      }
      setAccess(res)
      if (res.granted) {
        writeGrantSession(pres.slug, Boolean(res.allow_download || res.is_admin || isAdmin), Boolean(res.is_admin || isAdmin))
      } else if (res.status === 'wrong_password') {
        setFeedbackErr('كلمة السر غير صحيحة. تأكد من كتابتها بشكل صحيح وحاول مرة أخرى.')
      } else if (res.status === 'email_required') {
        setFeedbackErr('يرجى إدخال بريد إلكتروني صحيح.')
      }
    } catch (err) {
      setFeedbackErr(getErrorMessage(err, 'تعذر التحقق من البيانات'))
    } finally {
      setSubmitting(false)
    }
  }

  function handleCopyShareLink() {
    navigator.clipboard?.writeText(window.location.href).catch(() => {})
    setCopiedLink(true)
    window.setTimeout(() => setCopiedLink(false), 2000)
  }

  function handleFullscreen() {
    const el = viewerWrapRef.current
    if (!el) return
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {})
    } else {
      document.exitFullscreen?.().catch(() => {})
    }
  }

  function handlePrintActive() {
    if (!canDownload || !activeItem) return
    try {
      const win = iframeRef.current?.contentWindow
      if (win) {
        win.focus()
        win.print()
        return
      }
    } catch {
      // fallback to opening in new tab
    }
    window.open(activeItem.path, '_blank', 'noopener,noreferrer')
  }

  function handleOpenPresenter() {
    if (!activeItem || !pres) return
    writeGrantSession(pres.slug, true, true)
    window.open(`${activeItem.path}?presenter=1`, `ept_presenter_${pres.slug}_${activeItem.key}`, 'width=1160,height=740')
  }

  if (presLoading || authLoading || (pres && checking && !access)) {
    return (
      <div className="mx-auto max-w-4xl py-16 text-center">
        <div className="mx-auto mb-3 h-7 w-7 animate-spin rounded-full border-2 border-gold-400 border-t-transparent" />
        <p className="text-sm font-bold text-navy-600">جاري التحقق من صلاحية الوصول للعرض التقديمي...</p>
      </div>
    )
  }

  if (!pres) {
    return (
      <EmptyState
        title="العرض التقديمي غير موجود"
        description="ربما تم إخفاء هذا العرض مؤقتاً أو تغيّر رابطه."
        action={<ButtonLink to="/presentations" variant="primary" size="sm">العودة لقائمة العروض</ButtonLink>}
      />
    )
  }

  const modeMeta = PRESENTATION_ACCESS_MODE_LABELS[pres.access_mode]

  // GRANTED VIEW
  if (access?.granted || isAdmin) {
    return (
      <div className="space-y-4">
        <Card className="space-y-4 border-gold-300/60 bg-navy-950 text-white">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone="gold">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {isAdmin ? 'وضع الأدمن (تحكم كامل)' : 'تم التحقق والدخول'}
                </Pill>
                {isAdmin && <Pill tone={modeMeta.tone}>{modeMeta.short}</Pill>}
                {!canDownload && (
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-navy-100">
                    عرض فقط (التنزيل مغلق)
                  </span>
                )}
              </div>
              <h1 className="text-xl font-extrabold text-white sm:text-2xl">{pres.title_ar}</h1>
              {pres.subtitle_ar && <p className="text-xs text-navy-200 sm:text-sm">{pres.subtitle_ar}</p>}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && activeItem?.kind === 'slides' && (
                <Button variant="gold" size="sm" onClick={handleOpenPresenter}>
                  <Mic className="h-4 w-4" />
                  نافذة المحاضر
                </Button>
              )}
              {canDownload && activeItem && (
                <>
                  <Button variant="light" size="sm" onClick={handlePrintActive}>
                    <Download className="h-4 w-4" />
                    طباعة / PDF
                  </Button>
                  {isAdmin && (
                    <a
                      href={activeItem.path}
                      download
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/20"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      تنزيل HTML
                    </a>
                  )}
                </>
              )}
              <Button variant="light" size="sm" onClick={handleCopyShareLink}>
                <Copy className="h-4 w-4" />
                {copiedLink ? 'تم النسخ ✓' : 'نسخ الرابط'}
              </Button>
              {isAdmin && (
                <ButtonLink to="/admin/presentations" variant="outline" size="sm" className="border-gold-400/50 bg-white/10 text-gold-300 hover:bg-gold-400 hover:text-navy-950">
                  <Settings className="h-4 w-4" />
                  الصلاحيات والطلبات
                </ButtonLink>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
            <div className="flex flex-wrap gap-2">
              {pres.items.map((item) => {
                const isSelected = activeItem?.key === item.key
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setActiveKey(item.key)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-extrabold transition sm:text-sm ${
                      isSelected
                        ? 'bg-gold-400 text-navy-950 shadow-sm'
                        : 'bg-white/10 text-navy-100 hover:bg-white/20'
                    }`}
                  >
                    {item.kind === 'handout' ? '📄 ' : '🎞️ '}
                    {item.title_ar}
                  </button>
                )
              })}
            </div>

            <div className="flex items-center gap-2">
              {activeItem && (
                <a
                  href={`${activeItem.path}?${new URLSearchParams({
                    ...(canDownload ? {} : { nodownload: '1' }),
                  }).toString()}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-bold text-navy-100 hover:bg-white/20"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  تبويب مستقل
                </a>
              )}
              <button
                type="button"
                onClick={handleFullscreen}
                className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-bold text-navy-100 hover:bg-white/20"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                ملء الشاشة
              </button>
            </div>
          </div>
        </Card>

        {activeItem && (
          <div
            ref={viewerWrapRef}
            className="overflow-hidden rounded-2xl border-2 border-navy-200 bg-navy-950 shadow-lift"
          >
            <iframe
              key={iframeSrc}
              ref={iframeRef}
              src={iframeSrc}
              title={activeItem.title_ar}
              className="h-[78vh] min-h-[540px] w-full border-0 bg-[#040d21]"
              allow="fullscreen"
              allowFullScreen
            />
          </div>
        )}

        {linkedCourse && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-navy-100 bg-white px-4 py-3 text-xs text-navy-700">
            <span>
              هذا العرض مرتبط بـ <strong>{linkedCourse.title_ar}</strong>
            </span>
            <Link to={`/courses/${linkedCourse.id}`} className="font-bold text-navy-900 underline underline-offset-4">
              العودة لصفحة الحدث ←
            </Link>
          </div>
        )}
      </div>
    )
  }

  // LOCKED / GATE VIEW
  const status = access?.status ?? 'password_required'

  return (
    <div className="mx-auto max-w-xl space-y-5 py-6">
      <Card className="overflow-hidden border-gold-300/80 p-0 shadow-lift">
        <div className="bg-gradient-to-l from-navy-950 via-navy-900 to-navy-800 px-6 py-6 text-white">
          <div className="flex items-center justify-between gap-2">
            <Pill tone="gold">
              <Lock className="h-3.5 w-3.5" />
              محتوى محمي
            </Pill>
            <Pill tone={modeMeta.tone}>{modeMeta.short}</Pill>
          </div>
          <h1 className="mt-3 text-xl font-extrabold leading-snug">{pres.title_ar}</h1>
          {pres.subtitle_ar && <p className="mt-1.5 text-xs leading-relaxed text-navy-200">{pres.subtitle_ar}</p>}
        </div>

        <div className="space-y-4 p-6">
          {status === 'admin_only' && (
            <div className="space-y-2 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-center text-rose-900">
              <Lock className="mx-auto h-8 w-8 text-rose-600" />
              <p className="text-sm font-extrabold">هذا العرض خاص بالإدارة حالياً</p>
              <p className="text-xs text-rose-700">
                سيتم إتاحة العرض للمتدربين من قِبل <span dir="ltr">Eng. Seif El-Din</span> فور بدء الجلسة أو المراجعة.
              </p>
            </div>
          )}

          {status === 'enrollment_required' && (
            <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-center text-amber-950">
              <ShieldCheck className="mx-auto h-8 w-8 text-amber-600" />
              <p className="text-sm font-extrabold">هذا العرض متاح لمشتركي الحدث فقط</p>
              <p className="text-xs text-amber-800">
                يرجى تسجيل الدخول بحسابك المعتمد في الدورة المرتبطة أو التسجيل في الحدث أولاً.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {!user && (
                  <ButtonLink to="/signin" variant="primary" size="sm">
                    تسجيل الدخول
                  </ButtonLink>
                )}
                {linkedCourse && (
                  <ButtonLink to={`/courses/${linkedCourse.id}`} variant="gold" size="sm">
                    صفحة الحدث: {linkedCourse.title_ar}
                  </ButtonLink>
                )}
              </div>
            </div>
          )}

          {status === 'pending' && (
            <div className="space-y-3 rounded-2xl border-2 border-gold-400 bg-gold-50 p-5 text-center text-navy-950">
              <Clock className="mx-auto h-9 w-9 text-gold-600" />
              <p className="text-base font-extrabold">تم التحقق من كلمة السر بنجاح! ⏳</p>
              <p className="text-xs leading-relaxed text-navy-700">
                طلبك المسجّل بالإيميل (<strong dir="ltr">{email || user?.email}</strong>) قيد انتظار موافقة{' '}
                <strong dir="ltr">Eng. Seif El-Din</strong> (الأدمن). فور قبول طلبك، اضغط «تحديث الحالة» وسيفتح لك العرض مباشرة.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                <Button variant="gold" size="sm" loading={checking} onClick={() => runAccessCheck()}>
                  <RefreshCw className="h-4 w-4" />
                  تحديث الحالة الآن
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setAccess({ granted: false, status: 'password_required', allow_download: false, is_admin: false })}
                >
                  تغيير الإيميل
                </Button>
              </div>
            </div>
          )}

          {status === 'rejected' && (
            <div className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-center text-rose-900">
              <XCircle className="mx-auto h-8 w-8 text-rose-600" />
              <p className="text-sm font-extrabold">عذراً، لم تتم الموافقة على هذا الإيميل</p>
              <p className="text-xs text-rose-700">
                إذا كنت ترى أن هناك خطأ، يرجى التواصل مع إدارة الأكاديمية أو تجربة إيميل آخر معتمد.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setAccess({ granted: false, status: 'password_required', allow_download: false, is_admin: false })}
              >
                المحاولة بإيميل آخر
              </Button>
            </div>
          )}

          {(status === 'password_required' || status === 'wrong_password' || status === 'email_required') && (
            <form onSubmit={handleUnlockSubmit} className="space-y-4">
              <div className="rounded-xl bg-navy-50 px-3.5 py-2.5 text-xs leading-relaxed text-navy-800">
                {pres.access_mode === 'password_approval' ? (
                  <>
                    <CheckCircle2 className="ml-1 inline h-4 w-4 text-gold-600" />
                    أدخل اسمك وإيميلك وكلمة السر. بعد التحقق، سيُرسل طلبك إلى الأدمن للموافقة وتفعيل الدخول لك.
                  </>
                ) : (
                  <>
                    <KeyRound className="ml-1 inline h-4 w-4 text-emerald-600" />
                    أدخل إيميلك وكلمة السر الصحيحة ليفتح لك العرض والمذكرة فوراً.
                  </>
                )}
              </div>

              <Input
                label="الاسم الكامل"
                placeholder="مثال: أحمد محمد"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />

              <Input
                label="البريد الإلكتروني"
                type="email"
                dir="ltr"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <div className="relative">
                <Input
                  label="كلمة سر العرض"
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  placeholder="أدخل كلمة السر"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'إخفاء كلمة السر' : 'إظهار كلمة السر'}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute left-3 top-[34px] text-navy-500 hover:text-navy-900"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {feedbackErr && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{feedbackErr}</p>
              )}

              <Button type="submit" variant="gold" size="lg" className="w-full" loading={submitting}>
                <KeyRound className="h-4 w-4" />
                {pres.access_mode === 'password_approval' ? 'التحقق وإرسال طلب الدخول' : 'فتح العرض الآن'}
              </Button>
            </form>
          )}

          {linkedCourse && (
            <div className="border-t border-navy-100 pt-3 text-center">
              <Link to={`/courses/${linkedCourse.id}`} className="text-xs font-bold text-navy-700 hover:underline">
                العودة إلى صفحة: {linkedCourse.title_ar}
              </Link>
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}
