import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { Award, CheckCircle2, Clock, ExternalLink, KeyRound, Lock, PlayCircle, Presentation, Settings } from 'lucide-react'
import { CourseReelSidebar } from '@/components/CourseReelAd'
import { Pill } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import {
  lessonTypeLabels,
  toEmbedUrl,
  useCourseLessons,
  useMyLessonProgress,
  useToggleLessonComplete,
} from '@/features/courses/useCourseLessons'
import { useCourse } from '@/features/courses/useCourses'
import { useMyEnrollments, useRequestEnrollment } from '@/features/enrollments/useEnrollments'
import { coursePaymentSummary, useMyPayments } from '@/features/payments/usePayments'
import { calculateDiscount, lookupPromoCode } from '@/features/promo/usePromoCodes'
import { PRESENTATION_ACCESS_MODE_LABELS, useCoursePresentations } from '@/features/presentations/usePresentations'
import {
  INTENSIVE_COURSE_ID,
  INTENSIVE_REEL_DISMISS_KEY,
  openIntensiveReelModal,
} from '@/lib/promoReel'
import { publicMediaUrl } from '@/lib/storage'
import { formatEgp, getErrorMessage, safeUrl } from '@/lib/utils'
import type { PromoCode } from '@/types/db'

export function CourseDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user, profile, isAdmin } = useAuth()
  const { data: course, isLoading } = useCourse(id)
  const { data: myEnrollments = [] } = useMyEnrollments(user?.id)
  const { data: myPayments = [] } = useMyPayments(user?.id)
  const { data: lessons = [] } = useCourseLessons(id)
  const { data: coursePresentations = [] } = useCoursePresentations(id)
  const { data: progress = [] } = useMyLessonProgress(user?.id)
  const toggleLesson = useToggleLessonComplete()
  const requestEnrollment = useRequestEnrollment()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null)
  const initialInviteParam = (searchParams.get('promo') ?? '').trim().toUpperCase()
  const [inviteCodeInput, setInviteCodeInput] = useState(
    initialInviteParam || profile?.signup_promo_code || '',
  )
  const [verifiedInvitePromo, setVerifiedInvitePromo] = useState<PromoCode | null>(null)
  const [inviteChecking, setInviteChecking] = useState(false)
  const [inviteErr, setInviteErr] = useState('')
  const [reelDismissed, setReelDismissed] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && localStorage.getItem(INTENSIVE_REEL_DISMISS_KEY) === '1'
    } catch {
      return false
    }
  })

  function dismissReel() {
    setReelDismissed(true)
    try {
      localStorage.setItem(INTENSIVE_REEL_DISMISS_KEY, '1')
    } catch {
      // ignore storage failure
    }
  }

  useEffect(() => {
    if (!course?.require_invite_code) return
    const autoCode = initialInviteParam || profile?.signup_promo_code || ''
    if (!autoCode || verifiedInvitePromo) return
    setInviteCodeInput(autoCode)
    lookupPromoCode(autoCode, 'course', course.id)
      .then((promo) => {
        setVerifiedInvitePromo(promo)
        setInviteErr('')
      })
      .catch(() => {})
  }, [course?.id, course?.require_invite_code, initialInviteParam, profile?.signup_promo_code])

  async function verifyInviteCode() {
    if (!course) return
    setInviteErr('')
    setInviteChecking(true)
    try {
      const promo = await lookupPromoCode(inviteCodeInput, 'course', course.id)
      setVerifiedInvitePromo(promo)
      setError('')
    } catch (err) {
      setVerifiedInvitePromo(null)
      setInviteErr(getErrorMessage(err, 'كود الدعوة غير صالح لهذا الحدث'))
    } finally {
      setInviteChecking(false)
    }
  }

  if (isLoading) return <p className="text-sm text-navy-500">جاري تحميل بيانات الدورة...</p>
  if (!course) return <EmptyState title="الدورة غير موجودة" />

  const existing = myEnrollments.find(
    (e) => e.course_id === course.id && e.status !== 'cancelled' && e.status !== 'rejected',
  )
  const isApprovedEnrolled = existing?.status === 'approved'
  const activeInviteDiscount = Math.max(
    existing?.discount_egp ?? 0,
    verifiedInvitePromo ? calculateDiscount(course.price_egp, verifiedInvitePromo) : 0,
  )
  const paymentSummary = coursePaymentSummary(
    myPayments,
    course.id,
    course.price_egp,
    activeInviteDiscount,
  )
  const isPendingFullPayment =
    !isAdmin &&
    course.price_egp > 0 &&
    paymentSummary.remaining > 0 &&
    paymentSummary.hasPending &&
    paymentSummary.remainingAfterPending <= 0
  const isPartialPending =
    !isAdmin &&
    course.price_egp > 0 &&
    paymentSummary.remaining > 0 &&
    paymentSummary.hasPending &&
    paymentSummary.remainingAfterPending > 0
  const hasPayableRemaining =
    isApprovedEnrolled && !isAdmin && course.price_egp > 0 && paymentSummary.remainingAfterPending > 0
  const cover = publicMediaUrl(course.cover_path)
  const completedIds = new Set(progress.map((p) => p.lesson_id))
  const completedCount = lessons.filter((l) => completedIds.has(l.id)).length
  const progressPct = lessons.length > 0 ? Math.round((completedCount / lessons.length) * 100) : 0
  const hasFreeLessons = lessons.some((l) => l.is_free_preview)

  async function handleEnroll() {
    if (!user) {
      navigate('/signin')
      return
    }
    if (!course) return
    if (course.require_invite_code && !isAdmin && !verifiedInvitePromo) {
      setError('لكي يتم تفعيل الاشتراك في هذا الحدث يجب إدخال وتأكيد كود الدعوة من ليدر الدفعة أولاً.')
      return
    }
    setMessage('')
    setError('')
    try {
      const disc = verifiedInvitePromo ? calculateDiscount(course.price_egp, verifiedInvitePromo) : 0
      await requestEnrollment.mutateAsync({
        studentId: user.id,
        courseId: course.id,
        promoCodeId: verifiedInvitePromo?.id ?? null,
        promoCode: verifiedInvitePromo?.code ?? null,
        discountEgp: disc,
      })
      setMessage('تم إرسال طلب التسجيل بنجاح. يمكنك متابعة الحالة والمبلغ المطلوب من صفحة مدفوعاتي أو دوراتي.')
    } catch (err) {
      setError(getErrorMessage(err, 'تعذر إرسال طلب التسجيل'))
    }
  }

  const showReelSidebar = course.id === INTENSIVE_COURSE_ID && !reelDismissed

  return (
    <div className={showReelSidebar ? 'grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_310px]' : undefined}>
    <Card className="space-y-5">
      {cover && <img src={cover} alt={course.title_ar} className="max-h-80 w-full rounded-2xl bg-navy-950/5 object-contain" />}

      <div className="space-y-2">
        <Pill tone="neutral">{course.departments?.name_ar}</Pill>
        <h1 className="text-2xl font-bold text-navy-950">{course.title_ar}</h1>
        {course.title_en && (
          <p className="text-sm text-navy-400" dir="ltr">
            {course.title_en}
          </p>
        )}
      </div>

      <p className="whitespace-pre-line text-sm leading-relaxed text-navy-700 sm:text-base">{course.description_ar}</p>

      <div className="grid gap-3 rounded-xl bg-navy-50/70 p-4 sm:grid-cols-2">
        <div>
          <p className="text-xs text-navy-500">السعر</p>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-base font-bold text-navy-950">{formatEgp(course.price_egp)}</p>
            {course.compare_at_price_egp && course.compare_at_price_egp > course.price_egp && (
              <span className="text-xs text-navy-400 line-through">
                {formatEgp(course.compare_at_price_egp)}
              </span>
            )}
            {(course.discount_label_ar ||
              (course.compare_at_price_egp && course.compare_at_price_egp > course.price_egp)) && (
              <Pill tone="rejected">
                {course.discount_label_ar ||
                  `خصم ${Math.round(((course.compare_at_price_egp! - course.price_egp) / course.compare_at_price_egp!) * 100)}%`}
              </Pill>
            )}
          </div>
        </div>
        <div>
          <p className="text-xs text-navy-500">المدة</p>
          <p className="text-base font-semibold text-navy-950">{course.duration_text || '—'}</p>
        </div>
        <div className="sm:col-span-2 border-t border-navy-100 pt-2.5">
          <p className="text-xs text-navy-500">المتطلبات (Requirements)</p>
          <p className="text-sm font-semibold text-navy-900">
            {course.departments?.slug === 'technology' ||
            /برمجة|حاسب|icdl|أردوينو|ويب|تصميم|ذكاء|canva|photoshop/i.test(course.title_ar)
              ? 'كمبيوتر أو لاب توب للتطبيق العملي (PC / Laptop required) — لا يشترط خبرة مسبقة (No prior experience required)'
              : 'لا توجد متطلبات مسبقة (No prerequisites required)'}
          </p>
        </div>
      </div>

      {message && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
      {error && <p className="text-sm text-rose-600">{error}</p>}

      {course.require_invite_code &&
        !isAdmin &&
        (!isApprovedEnrolled ||
          (paymentSummary.remainingAfterPending > 0 &&
            !paymentSummary.hasAppliedPaymentDiscount &&
            !existing?.promo_code)) && (
        <div className="space-y-3 rounded-2xl border-2 border-amber-400 bg-amber-50 p-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold text-amber-900 sm:text-sm">
            <KeyRound className="h-4 w-4 shrink-0 text-amber-700" />
            <span>لكي يتم تفعيل الاشتراك يجب إدخال كود الدعوة (من ليدر الدفعة)</span>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[200px] flex-1">
              <Input
                label="كود الدعوة الخاص بهذا الحدث"
                placeholder="مثال: EPT-AB12"
                value={inviteCodeInput}
                onChange={(e) => {
                  setInviteCodeInput(e.target.value.toUpperCase())
                  setVerifiedInvitePromo(null)
                }}
                dir="ltr"
              />
            </div>
            <Button type="button" variant="gold" loading={inviteChecking} onClick={verifyInviteCode}>
              تأكيد كود الدعوة
            </Button>
          </div>
          {verifiedInvitePromo && (
            <p className="text-xs font-bold leading-relaxed text-emerald-800">
              {paymentSummary.remaining <= 0 ? (
                <>
                  تم تأكيد الكود <span dir="ltr">{verifiedInvitePromo.code}</span> ✓ — تم سداد رسوم الدورة بالكامل ({formatEgp(paymentSummary.paidCash)})!
                </>
              ) : paymentSummary.paidCash > 0 || paymentSummary.pendingCash > 0 ? (
                <>
                  تم تأكيد كود الدعوة <span dir="ltr">{verifiedInvitePromo.code}</span> ✓ — السعر بعد الخصم{' '}
                  {formatEgp(paymentSummary.netCoursePrice)} • تم سداد {formatEgp(paymentSummary.paidCash)}
                  {paymentSummary.pendingCash > 0
                    ? ` (+ ${formatEgp(paymentSummary.pendingCash)} قيد المراجعة)`
                    : ''}
                  {' '}• باقي عليك {formatEgp(paymentSummary.remainingAfterPending)} فقط.
                </>
              ) : (
                <>
                  تم تأكيد كود الدعوة <span dir="ltr">{verifiedInvitePromo.code}</span> ✓
                  {course.price_egp > 0 && (() => {
                    const disc = calculateDiscount(course.price_egp, verifiedInvitePromo)
                    const net = Math.max(0, course.price_egp - disc)
                    return disc > 0
                      ? ` — السعر بعد الخصم: ${formatEgp(net)} بدلاً من ${formatEgp(course.price_egp)}`
                      : ''
                  })()}
                  {' '}— يمكنك الآن إرسال طلب الاشتراك أو الدفع.
                </>
              )}
            </p>
          )}
          {inviteErr && <p className="text-xs font-bold text-rose-700">{inviteErr}</p>}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        {existing ? (
          <>
            <ButtonLink to="/student/courses" variant="primary">
              عرض حالة التسجيل في دوراتي
            </ButtonLink>
            {course.price_egp > 0 && (
              <ButtonLink to="/student/payments" variant="outline">
                متابعة المدفوعات
              </ButtonLink>
            )}
          </>
        ) : (
          <Button onClick={handleEnroll} loading={requestEnrollment.isPending}>
            طلب التسجيل في الدورة
          </Button>
        )}
        {course.price_egp > 0 && !isApprovedEnrolled && !isPendingFullPayment && (
          <>
            <ButtonLink
              to={
                user
                  ? `/student/pay?courseId=${course.id}&amount=${isPartialPending ? paymentSummary.remainingAfterPending : course.price_egp}${verifiedInvitePromo ? `&promo=${encodeURIComponent(verifiedInvitePromo.code)}` : ''}`
                  : '/signin'
              }
              variant="gold"
            >
              {isPartialPending
                ? `سداد المبلغ المتبقي (${formatEgp(paymentSummary.remainingAfterPending)})`
                : 'الدفع المباشر (متاح كود الخصم)'}
            </ButtonLink>
            {!isPartialPending && course.price_egp > 200 && (
              <ButtonLink
                to={
                  user
                    ? `/student/pay?courseId=${course.id}&amount=200${verifiedInvitePromo ? `&promo=${encodeURIComponent(verifiedInvitePromo.code)}` : ''}`
                    : '/signin'
                }
                variant="outline"
                className="border-gold-400 text-gold-700 hover:bg-gold-50"
              >
                دفع ديبوزيت حجز (200 ج.م)
              </ButtonLink>
            )}
          </>
        )}
        {isPendingFullPayment && (
          <ButtonLink
            to="/student/payments"
            variant="outline"
            className="border-amber-400 text-amber-800 hover:bg-amber-50"
          >
            <Clock className="h-4 w-4" />
            إيصال السداد قيد مراجعة الإدارة — متابعة الطلب
          </ButtonLink>
        )}
        {hasPayableRemaining && (
          <ButtonLink
            to={`/student/pay?courseId=${course.id}&amount=${paymentSummary.remainingAfterPending}`}
            variant="gold"
          >
            سداد المبلغ المتبقي ({formatEgp(paymentSummary.remainingAfterPending)}) لفتح الامتحان والشهادة
          </ButtonLink>
        )}
        <ButtonLink to="/courses" variant="outline">
          العودة للدورات
        </ButtonLink>
      </div>

      {isApprovedEnrolled && !isAdmin && (course.price_egp === 0 || paymentSummary.remaining <= 0) && (
        <div className="space-y-2.5 rounded-2xl border-2 border-emerald-400 bg-emerald-50 p-4 text-emerald-950">
          <div className="flex items-center gap-2 text-sm font-extrabold text-emerald-900">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <span>تم تفعيل اشتراكك وسداد الرسوم بالكامل ✓</span>
          </div>
          <p className="text-xs leading-relaxed text-emerald-900">
            فُتح لك الآن: محتوى الدورة، غرف المحاضرات المباشرة، والامتحان النهائي لاستخراج الشهادة المعتمدة.
          </p>
          <div className="flex flex-wrap gap-2">
            <ButtonLink to="/certificates" variant="gold" size="sm">
              دخول الامتحان والشهادة 🎓
            </ButtonLink>
            <ButtonLink to="/rooms" variant="outline" size="sm">
              غرف المحاضرات
            </ButtonLink>
          </div>
        </div>
      )}

      {isPendingFullPayment ? (
        <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-xs text-amber-950">
          <div className="flex items-center gap-2 font-extrabold text-sm text-amber-800">
            <Clock className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              تم إرسال إيصال السداد ({formatEgp(paymentSummary.pendingCash)}) — جاري مراجعته من الإدارة في انتظار تأكيد تسديد الرسوم
            </span>
          </div>
          <p className="mt-1">
            شكراً لك! سيقوم الأدمن بمراجعة الإيصال وتأكيد تسديد الرسوم قريباً، وفور الاعتماد سيُفتح لك الامتحان النهائي والشهادة المعتمدة تلقائياً.
          </p>
        </div>
      ) : isPartialPending ? (
        <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-xs text-amber-950">
          <div className="flex items-center gap-2 font-extrabold text-sm text-amber-800">
            <Clock className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              تم اعتماد {formatEgp(paymentSummary.paidCash)} • إيصال قيد المراجعة بمبلغ {formatEgp(paymentSummary.pendingCash)} • متبقي عليك {formatEgp(paymentSummary.remainingAfterPending)}
            </span>
          </div>
          <p className="mt-1">
            الإيصال المرسل حالياً قيد مراجعة الإدارة. عند سداد المبلغ المتبقي واعتماد الإيصالات سيُفتح لك الامتحان النهائي والشهادة المعتمدة.
          </p>
        </div>
      ) : hasPayableRemaining ? (
        <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-xs text-amber-950">
          <p className="font-extrabold text-sm">
            تم سداد {formatEgp(paymentSummary.paidCash)} من رسوم الدورة — متبقي عليك {formatEgp(paymentSummary.remainingAfterPending)}
          </p>
          <p className="mt-1">
            يمكنك متابعة محتوى الدورة الآن، ولكن لن يُفتح لك الامتحان النهائي أو الشهادة المعتمدة إلا بعد سداد المبلغ المتبقي بالكامل.
          </p>
          {paymentSummary.latestRejected && (
            <p className="mt-1.5 font-semibold text-rose-600">
              تم رفض آخر إيصال مرسل
              {paymentSummary.latestRejected.decision_reason ? ` (${paymentSummary.latestRejected.decision_reason})` : ''} — يمكنك إرسال إيصال جديد.
            </p>
          )}
        </div>
      ) : null}

      {coursePresentations.length > 0 && (
        <div className="space-y-3 rounded-2xl border-2 border-gold-400/80 bg-gradient-to-l from-navy-950 via-navy-900 to-navy-800 p-5 text-white shadow-lift">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Presentation className="h-5 w-5 text-gold-400" />
              <h2 className="text-base font-extrabold sm:text-lg">العروض التقديمية والمذكرة التفاعلية للحدث</h2>
            </div>
            {isAdmin && (
              <ButtonLink
                to="/admin/presentations"
                variant="outline"
                size="sm"
                className="border-gold-400/50 bg-white/10 text-gold-300 hover:bg-gold-400 hover:text-navy-950"
              >
                <Settings className="h-3.5 w-3.5" />
                إدارة الصلاحيات والطلبات
              </ButtonLink>
            )}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {coursePresentations.map((pres) => {
              const meta = PRESENTATION_ACCESS_MODE_LABELS[pres.access_mode]
              return (
                <div
                  key={pres.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-xs"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Pill tone="gold">{meta.short}</Pill>
                      {pres.session_label && (
                        <span className="text-[11px] font-bold text-navy-200">{pres.session_label}</span>
                      )}
                    </div>
                    <p className="text-sm font-extrabold text-white">{pres.title_ar}</p>
                    {pres.subtitle_ar && <p className="text-xs leading-relaxed text-navy-200">{pres.subtitle_ar}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <ButtonLink to={`/presentations/${pres.slug}`} variant="gold" size="sm">
                      <Lock className="h-3.5 w-3.5" />
                      فتح العرض والمذكرة
                    </ButtonLink>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {lessons.length > 0 && (
        <div className="space-y-4 border-t border-navy-100 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-navy-950">محتوى ودروس الدورة ({lessons.length})</h2>
              {hasFreeLessons && (
                <p className="text-xs text-emerald-700 font-semibold">
                  محتوى مجاني متاح للدراسة — وعند إتمام المنهج يمكنك دخول الامتحان النهائي وطلب الشهادة المعتمدة (حسب رسوم الشهادة المحددة).
                </p>
              )}
            </div>
            {user && (
              <span className="rounded-xl bg-navy-100 px-3 py-1 text-xs font-bold text-navy-900">
                نسبة الإنجاز: {progressPct}% ({completedCount}/{lessons.length})
              </span>
            )}
          </div>

          {user && (
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-navy-100">
              <div
                className="h-full rounded-full bg-gradient-to-l from-gold-400 to-emerald-500 transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          <div className="space-y-3">
            {lessons.map((lesson, idx) => {
              const unlocked = isAdmin || isApprovedEnrolled || course.price_egp === 0 || lesson.is_free_preview
              const done = completedIds.has(lesson.id)
              const embedUrl = unlocked ? toEmbedUrl(lesson.content_url) : null
              const isOpen = activeLessonId === lesson.id
              return (
                <div key={lesson.id} className="rounded-2xl border border-navy-100 bg-white p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      {unlocked ? (
                        done ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                        ) : (
                          <PlayCircle className="h-5 w-5 text-gold-600 shrink-0" />
                        )
                      ) : (
                        <Lock className="h-5 w-5 text-navy-400 shrink-0" />
                      )}
                      <div>
                        <p className="text-sm font-bold text-navy-950">
                          {idx + 1}. {lesson.title_ar}
                        </p>
                        <p className="text-[11px] text-navy-500">
                          {lessonTypeLabels[lesson.lesson_type]} {lesson.is_free_preview ? '• مجاني' : '• للمشتركين'}
                        </p>
                      </div>
                    </div>

                    {unlocked && (
                      <div className="flex flex-wrap items-center gap-2">
                        {embedUrl && (
                          <Button
                            size="sm"
                            variant={isOpen ? 'outline' : 'primary'}
                            onClick={() => setActiveLessonId(isOpen ? null : lesson.id)}
                          >
                            {isOpen ? 'إخفاء العرض' : 'عرض هنا'}
                          </Button>
                        )}
                        {safeUrl(lesson.content_url) && (
                          <a
                            href={safeUrl(lesson.content_url)!}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-xl border border-navy-200 px-3 py-1.5 text-xs font-bold text-navy-800 hover:bg-navy-50"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            فتح الرابط
                          </a>
                        )}
                        {user && (
                          <Button
                            size="sm"
                            variant={done ? 'outline' : 'gold'}
                            loading={toggleLesson.isPending}
                            onClick={() =>
                              toggleLesson.mutate({ userId: user.id, lessonId: lesson.id, completed: done })
                            }
                          >
                            {done ? 'مكتمل ✓' : 'تم الانتهاء'}
                          </Button>
                        )}
                      </div>
                    )}
                  </div>

                  {isOpen && embedUrl && (
                    <div className="aspect-video w-full overflow-hidden rounded-xl border border-navy-100 bg-navy-950">
                      <iframe
                        src={embedUrl}
                        title={lesson.title_ar}
                        className="h-full w-full"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {user && lessons.length > 0 && completedCount === lessons.length && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-emerald-400 bg-emerald-50 p-4">
              <div className="flex items-center gap-2 text-emerald-950">
                <Award className="h-6 w-6 text-emerald-600" />
                <div>
                  <p className="text-sm font-bold">مبروك! أتممت جميع دروس الدورة 🎉</p>
                  <p className="text-xs text-emerald-800">
                    يمكنك الآن دخول الامتحان النهائي والحصول على الشهادة المعتمدة.
                  </p>
                </div>
              </div>
              <ButtonLink to="/certificates" variant="gold" size="sm">
                دخول الامتحان وطلب الشهادة
              </ButtonLink>
            </div>
          )}
        </div>
      )}
    </Card>
    {course.id === INTENSIVE_COURSE_ID && (
      <AnimatePresence>
        {!reelDismissed && (
          <CourseReelSidebar onDismiss={dismissReel} onExpand={openIntensiveReelModal} />
        )}
      </AnimatePresence>
    )}
    </div>
  )
}
