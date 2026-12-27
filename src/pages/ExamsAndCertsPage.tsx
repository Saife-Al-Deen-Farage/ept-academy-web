import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Award, CheckCircle2, Clock, ExternalLink, FileCheck2, Globe2, GraduationCap, KeyRound, Lock, Sparkles, X } from 'lucide-react'
import { CertificateCard } from '@/components/CertificateCard'
import { Pill } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { FileInput, Input } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import { useCourseLessonCounts, useMyLessonProgress } from '@/features/courses/useCourseLessons'
import { useCourses } from '@/features/courses/useCourses'
import { useMyEnrollments } from '@/features/enrollments/useEnrollments'
import { coursePaymentSummary, useMyPayments } from '@/features/payments/usePayments'
import {
  deduplicateStudentCerts,
  getBestAttemptScore,
  getEffectiveCertFee,
  useExamQuestions,
  useMyAttempts,
  useMyCertificates,
  usePublishedExams,
  useRequestCertificate,
  useSubmitExamAttempt,
} from '@/features/exams/useExams'
import { useSiteSettings } from '@/features/settings/useSettings'
import { publicMediaUrl } from '@/lib/storage'
import { supabase } from '@/lib/supabase'
import { formatEgp, getErrorMessage, isInternalUrl, safeUrl } from '@/lib/utils'
import type { Exam, ExamAccessMode } from '@/types/db'

export function ExamsAndCertsPage() {
  const { user, profile, isAdmin } = useAuth()
  const { data: site } = useSiteSettings()
  const { data: courses = [] } = useCourses(true)
  const { data: myPayments = [] } = useMyPayments(user?.id)
  const { data: exams = [], isLoading } = usePublishedExams(true)
  const { data: rawMyCerts = [] } = useMyCertificates(user?.id)
  const myCerts = deduplicateStudentCerts(rawMyCerts)
  const { data: attempts = [] } = useMyAttempts(user?.id)
  const { data: myEnrollments = [] } = useMyEnrollments(user?.id)
  const { data: lessonMap = {} } = useCourseLessonCounts(Boolean(user))
  const { data: myLessonProgress = [] } = useMyLessonProgress(user?.id)
  const completedLessonSet = new Set(myLessonProgress.map((p) => p.lesson_id))

  const [activeExam, setActiveExam] = useState<Exam | null>(null)
  const { data: questions = [] } = useExamQuestions(activeExam?.id)
  const submitAttempt = useSubmitExamAttempt()
  const requestCert = useRequestCertificate()

  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [activePortal, setActivePortal] = useState<'international' | 'academy' | 'my_certs' | 'special_event' | null>(null)
  const [nowTick, setNowTick] = useState(() => Date.now())
  const [result, setResult] = useState<{ score: number; passed: boolean; correct: number; total: number } | null>(null)
  const [proofFiles, setProofFiles] = useState<Record<string, File | null>>({})
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null)
  const deadlineMsRef = useRef<number | null>(null)
  const autoSubmittedRef = useRef(false)
  const [unlockedExamIds, setUnlockedExamIds] = useState<string[]>([])
  const [proofUnlockFiles, setProofUnlockFiles] = useState<Record<string, File | null>>({})
  const [proofUnlockedExamIds, setProofUnlockedExamIds] = useState<string[]>([])
  const [accessCodeInput, setAccessCodeInput] = useState('')
  const [accessCodeErr, setAccessCodeErr] = useState('')
  const [checkingCode, setCheckingCode] = useState(false)
  const [intlProviderFilter, setIntlProviderFilter] = useState<'all' | 'microsoft' | 'google' | 'amazon'>('all')
  const [expandedDescIds, setExpandedDescIds] = useState<Record<string, boolean>>({})

  function evaluateExamAccess(exam: Exam) {
    if (isAdmin) {
      return { canStartDirectly: true, needsCodeOrProof: false, blockKind: null as null | 'enroll' | 'payment_pending' | 'payment' | 'lessons', remainingFee: 0, doneLessons: 0, totalLessons: 0 }
    }
    const mode: ExamAccessMode = exam.access_mode ?? (exam.course_id ? 'course_completed_only' : 'open')
    const enrolledRecord = exam.course_id
      ? myEnrollments.find((en) => en.course_id === exam.course_id && en.status === 'approved')
      : undefined
    const enrolled = Boolean(enrolledRecord)
    const linkedCourse = exam.course_id ? courses.find((c) => c.id === exam.course_id) : null
    const paySum =
      linkedCourse && linkedCourse.price_egp > 0 && exam.course_id
        ? coursePaymentSummary(
            myPayments,
            exam.course_id,
            linkedCourse.price_egp,
            enrolledRecord?.discount_egp ?? 0,
          )
        : null
    const remainingFee = paySum?.remaining ?? 0
    const courseLessonIds = exam.course_id ? (lessonMap[exam.course_id] ?? []) : []
    const doneLessons = courseLessonIds.filter((lid) => completedLessonSet.has(lid)).length
    const lessonsIncomplete = courseLessonIds.length > 0 && doneLessons < courseLessonIds.length
    const isCourseCompleted = enrolled && remainingFee <= 0 && !lessonsIncomplete

    if (mode === 'open') {
      return { canStartDirectly: true, needsCodeOrProof: false, blockKind: null, remainingFee: 0, doneLessons, totalLessons: courseLessonIds.length }
    }
    if (mode === 'code_or_proof') {
      return {
        canStartDirectly: isCourseCompleted,
        needsCodeOrProof: !isCourseCompleted,
        blockKind: null,
        remainingFee,
        doneLessons,
        totalLessons: courseLessonIds.length,
      }
    }
    // course_completed_only
    if (!exam.course_id || isCourseCompleted) {
      return { canStartDirectly: true, needsCodeOrProof: false, blockKind: null, remainingFee: 0, doneLessons, totalLessons: courseLessonIds.length }
    }
    if (!enrolled) {
      return { canStartDirectly: false, needsCodeOrProof: false, blockKind: 'enroll' as const, remainingFee: 0, doneLessons, totalLessons: courseLessonIds.length }
    }
    if (remainingFee > 0) {
      if (paySum?.hasPending && paySum.remainingAfterPending <= 0) {
        return { canStartDirectly: false, needsCodeOrProof: false, blockKind: 'payment_pending' as const, remainingFee: 0, doneLessons, totalLessons: courseLessonIds.length }
      }
      return {
        canStartDirectly: false,
        needsCodeOrProof: false,
        blockKind: 'payment' as const,
        remainingFee: paySum?.remainingAfterPending ?? remainingFee,
        doneLessons,
        totalLessons: courseLessonIds.length,
      }
    }
    return { canStartDirectly: false, needsCodeOrProof: false, blockKind: 'lessons' as const, remainingFee: 0, doneLessons, totalLessons: courseLessonIds.length }
  }

  const isExamUnlocked = Boolean(
    activeExam &&
      (isAdmin ||
        (activeExam.access_mode === 'code_or_proof'
          ? evaluateExamAccess(activeExam).canStartDirectly ||
            unlockedExamIds.includes(activeExam.id) ||
            proofUnlockedExamIds.includes(activeExam.id)
          : !activeExam.access_code?.trim() || unlockedExamIds.includes(activeExam.id))),
  )

  const handleSubmitExam = useCallback(async () => {
    if (!activeExam || submitAttempt.isPending) return
    setErr('')
    try {
      const res = await submitAttempt.mutateAsync({ examId: activeExam.id, answers })
      setResult(res)
      if (res.passed && user) {
        const alreadyRequested = myCerts.some(
          (c) => c.exam_id === activeExam.id && c.status !== 'rejected',
        )
        if (!alreadyRequested) {
          await requestCert.mutateAsync({
            studentId: user.id,
            exam: activeExam,
            holderName: profile?.full_name || user.email || 'طالب بالأكاديمية',
            proofFile: proofUnlockFiles[activeExam.id] ?? null,
          })
        }
      }
    } catch (e) {
      setErr(getErrorMessage(e, 'تعذر إرسال الإجابات'))
    }
  }, [activeExam, answers, submitAttempt, user, myCerts, requestCert, profile?.full_name, proofUnlockFiles])

  useEffect(() => {
    autoSubmittedRef.current = false
    setAccessCodeInput('')
    setAccessCodeErr('')
    if (activeExam && activeExam.duration_minutes > 0 && !result && isExamUnlocked) {
      const totalSecs = activeExam.duration_minutes * 60
      deadlineMsRef.current = Date.now() + totalSecs * 1000
      setRemainingSeconds(totalSecs)
    } else {
      deadlineMsRef.current = null
      setRemainingSeconds(null)
    }
  }, [activeExam?.id, activeExam?.duration_minutes, result, isExamUnlocked])

  useEffect(() => {
    if (remainingSeconds === null || result) return
    if (remainingSeconds <= 0) {
      if (!autoSubmittedRef.current && questions.length > 0 && !submitAttempt.isPending) {
        autoSubmittedRef.current = true
        setMsg('انتهى وقت الامتحان وتم تسليم إجاباتك تلقائياً.')
        void handleSubmitExam()
      }
      return
    }
    const timer = window.setInterval(() => {
      if (!deadlineMsRef.current) return
      const next = Math.max(0, Math.ceil((deadlineMsRef.current - Date.now()) / 1000))
      setRemainingSeconds(next)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [remainingSeconds, result, questions.length, handleSubmitExam, submitAttempt.isPending])

  function formatCountdown(secs: number) {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  useEffect(() => {
    const t = window.setInterval(() => setNowTick(Date.now()), 30000)
    return () => window.clearInterval(t)
  }, [])

  function formatPromoRemaining(endsAt: Date | null) {
    if (!endsAt) return null
    const diffMs = endsAt.getTime() - nowTick
    if (diffMs <= 0) return null
    const totalMins = Math.floor(diffMs / 60000)
    const days = Math.floor(totalMins / (60 * 24))
    const hours = Math.floor((totalMins % (60 * 24)) / 60)
    const mins = totalMins % 60
    if (days > 0) return `${days} يوم و ${hours} ساعة`
    if (hours > 0) return `${hours} ساعة و ${mins} دقيقة`
    return `${mins} دقيقة`
  }

  const internationalExams = exams.filter((e) => e.exam_kind === 'international_prep')
  const academyExams = exams.filter((e) => e.exam_kind !== 'international_prep')

  const intlCerts = myCerts.filter((c) => {
    const ex = exams.find((e) => e.id === c.exam_id)
    return ex?.exam_kind === 'international_prep' && c.status !== 'rejected'
  })
  const paidIntlCount = intlCerts.filter(
    (c) => Number(c.fee_egp) > 0 && (c.fee_paid === true || c.status === 'issued'),
  ).length
  const freeIntlUsed = intlCerts.filter((c) => Number(c.fee_egp) === 0 && c.status === 'issued').length
  const isThirdIntlFree = Boolean(user) && Math.floor(paidIntlCount / 2) > freeIntlUsed
  const remainingForFree = isThirdIntlFree ? 0 : Math.max(0, 2 - (paidIntlCount % 2))

  async function handleRequestCertificate(exam: Exam, file?: File | null) {
    if (!user) return
    setErr('')
    setMsg('')
    try {
      await requestCert.mutateAsync({
        studentId: user.id,
        exam,
        holderName: profile?.full_name || user.email || 'طالب بالأكاديمية',
        proofFile: file ?? proofUnlockFiles[exam.id] ?? null,
      })
      setProofFiles((prev) => ({ ...prev, [exam.id]: null }))
      const effFee = getEffectiveCertFee(exam).fee
      const hasProof = Boolean(file ?? proofUnlockFiles[exam.id])
      const isInstantFree = effFee <= 0 && !exam.external_provider && !hasProof && exam.cert_auto_issue !== false
      const needsAdminReview = effFee <= 0 && !exam.external_provider && (hasProof || exam.cert_auto_issue === false)
      setMsg(
        isInstantFree
          ? 'تم إصدار شهادتك المجانية فوراً! يمكنك تحميلها PDF أو مشاركتها الآن من قسم شهاداتي أدناه.'
          : needsAdminReview
            ? 'انتظر حتى يعتمد الأدمن شهادتك بعد أن يراجع بياناتك التي اشتركت بها في الإيفنت، وسيتم الرد عليك قريباً.'
            : 'تم تسجيل طلب الشهادة بنجاح! يمكنك متابعة حالتها أسفل الصفحة.',
      )
    } catch (e) {
      setErr(getErrorMessage(e, 'تعذر طلب الشهادة'))
    }
  }

  const specialUrlMatch = site?.special_event_url?.match(/\/courses\/([0-9a-f-]{36})/i)
  const specialCourse =
    (specialUrlMatch ? courses.find((c) => c.id === specialUrlMatch[1]) : undefined) ??
    courses.find((c) => c.id === '98e31344-753e-46bc-a902-b1b31d0aad31') ??
    courses.find((c) => c.require_invite_code) ??
    courses.find((c) => c.title_ar.includes('الإجازة') || c.discount_label_ar?.includes('4 أيام')) ??
    courses[0]
  const specialEventTitle =
    site?.special_event_title?.trim() || specialCourse?.title_ar || 'الحدث التدريبي الخاص'

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-navy-900">الشهادات والامتحانات الدولية</h1>
        <p className="text-sm text-navy-600">
          اجتز الاختبارات، أو ارفع شهاداتك الدولية (Google / Amazon)، واحصل على شهادة الأكاديمية برمز QR فريد.
        </p>
      </div>

      {msg && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</p>}
      {err && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{err}</p>}

      {/* Active Exam Runner */}
      {activeExam && (
        <Card className="space-y-5 border-2 border-navy-300">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-navy-950">{activeExam.title_ar}</h2>
              <p className="text-xs text-navy-500">
                درجة النجاح: {activeExam.passing_score}% • المكافأة: {activeExam.points_reward} نقطة
                {activeExam.duration_minutes > 0 ? ` • المدة: ${activeExam.duration_minutes} دقيقة` : ''}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {remainingSeconds !== null && !result && (
                <div
                  dir="ltr"
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-bold ${
                    remainingSeconds <= 30
                      ? 'animate-pulse bg-rose-100 text-rose-700'
                      : remainingSeconds <= 120
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-navy-100 text-navy-900'
                  }`}
                >
                  <Clock className="h-4 w-4" />
                  <span>{formatCountdown(remainingSeconds)}</span>
                </div>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setActiveExam(null)
                  setResult(null)
                  setAnswers({})
                  setMsg('')
                  setErr('')
                }}
              >
                إغلاق
              </Button>
            </div>
          </div>

          {result ? (
            <div className="space-y-4">
              <div className={`space-y-3 rounded-2xl p-5 ${result.passed ? 'bg-emerald-50 text-emerald-950' : 'bg-rose-50 text-rose-950'}`}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-lg font-bold">
                    {result.passed ? 'مبروك! نجحت في الاختبار 🎉' : 'لم تصل لدرجة النجاح هذه المرة'}
                  </p>
                  <span className="rounded-xl bg-white/90 px-3 py-1 text-base font-extrabold shadow-sm">
                    {result.score}%
                  </span>
                </div>
                <p className="text-sm">
                  النتيجة: <strong>{result.score}%</strong> ({result.correct} إجابة صحيحة من {result.total})
                </p>
                {result.passed && (() => {
                  const existing = myCerts.find((c) => c.exam_id === activeExam.id && c.status !== 'rejected')
                  if (existing) {
                    return (
                      <p className="text-xs font-bold text-emerald-800">
                        {existing.status === 'issued'
                          ? 'تم إصدار شهادتك بالفعل ✓ يمكنك تحميلها من قسم شهاداتي أدناه.'
                          : existing.status === 'pending_review'
                            ? 'انتظر حتى يعتمد الأدمن شهادتك بعد أن يراجع بياناتك التي اشتركت بها في الإيفنت، وسيتم الرد عليك قريباً.'
                            : 'تم تسجيل طلب الشهادة — يمكنك سداد الرسوم من قسم شهاداتي أدناه.'}
                      </p>
                    )
                  }
                  return (
                    <Button variant="gold" onClick={() => handleRequestCertificate(activeExam)} loading={requestCert.isPending}>
                      طلب إصدار الشهادة الآن
                    </Button>
                  )
                })()}
              </div>

              {(() => {
                const wrongQuestions = questions
                  .map((q, idx) => ({ q, idx, chosen: answers[q.id] }))
                  .filter(({ q, chosen }) => chosen !== q.correct_index)

                if (wrongQuestions.length === 0) {
                  return (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm font-bold text-emerald-900">
                      ممتاز! أجبت على جميع الأسئلة بشكل صحيح بدون أي أخطاء 💯
                    </div>
                  )
                }

                return (
                  <div className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50/40 p-4">
                    <h3 className="text-sm font-bold text-rose-900">
                      مراجعة الأسئلة التي أخطأت فيها ({wrongQuestions.length} سؤال)
                    </h3>
                    <div className="space-y-2.5">
                      {wrongQuestions.map(({ q, idx, chosen }) => (
                        <div key={q.id} className="space-y-1.5 rounded-xl border border-rose-100 bg-white p-3 text-xs">
                          <p className="font-bold text-navy-900">
                            {idx + 1}. {q.question_ar}
                          </p>
                          <p className="text-rose-700">
                            <strong>إجابتك:</strong>{' '}
                            {chosen !== undefined && q.options[chosen] !== undefined
                              ? q.options[chosen]
                              : 'لم يتم اختيار إجابة'}
                          </p>
                          <p className="text-emerald-700">
                            <strong>الإجابة الصحيحة:</strong> {q.options[q.correct_index]}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })()}
            </div>
          ) : !isExamUnlocked && activeExam.access_mode === 'code_or_proof' ? (
            <div className="space-y-5 rounded-2xl border-2 border-gold-300 bg-gold-50/50 p-5">
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-bold text-navy-950">
                  <KeyRound className="h-5 w-5 text-gold-600" />
                  <span>هذا الامتحان متاح لغير المسجلين عبر كود اجتياز أو إثبات إتمام الدورة</span>
                </div>
                <p className="text-xs text-navy-700">
                  إذا لم تكن مشتركاً ومتمّاً للدورة على المنصة، اختر إحدى الطريقتين التاليتين لفتح الامتحان:
                </p>
              </div>

              <div className={`grid gap-4 ${activeExam.access_code?.trim() ? 'md:grid-cols-2' : 'grid-cols-1'}`}>
                {activeExam.access_code?.trim() && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault()
                      if (!activeExam || checkingCode) return
                      setCheckingCode(true)
                      setAccessCodeErr('')
                      try {
                        const { data: ok, error: rpcErr } = await supabase.rpc('verify_exam_access_code', {
                          p_exam_id: activeExam.id,
                          p_code: accessCodeInput.trim(),
                        })
                        if (rpcErr) throw rpcErr
                        if (ok) {
                          setUnlockedExamIds((prev) => [...prev, activeExam.id])
                          setAccessCodeErr('')
                        } else {
                          setAccessCodeErr('كود الاجتياز غير صحيح — تأكد من الكود الذي استلمته من الأكاديمية أو المدرب.')
                        }
                      } catch {
                        const entered = accessCodeInput.trim().toLowerCase()
                        const expected = (activeExam.access_code || '').trim().toLowerCase()
                        if (entered && entered === expected) {
                          setUnlockedExamIds((prev) => [...prev, activeExam.id])
                        } else {
                          setAccessCodeErr('كود الاجتياز غير صحيح — تأكد من الكود الذي استلمته من الأكاديمية أو المدرب.')
                        }
                      } finally {
                        setCheckingCode(false)
                      }
                    }}
                    className="space-y-3 rounded-2xl border border-navy-200 bg-white p-4"
                  >
                    <p className="text-sm font-bold text-navy-900">1) الدخول بكود اجتياز الدورة</p>
                    <p className="text-[11px] text-navy-600">
                      أدخل الكود الذي حصلت عليه عند إتمام الدورة لفتح الامتحان فوراً.
                    </p>
                    <Input
                      label="كود اجتياز الدورة"
                      required
                      dir="ltr"
                      placeholder="أدخل الكود هنا..."
                      value={accessCodeInput}
                      onChange={(e) => setAccessCodeInput(e.target.value)}
                    />
                    {accessCodeErr && <p className="text-xs font-bold text-rose-600">{accessCodeErr}</p>}
                    <Button type="submit" variant="gold" className="w-full" loading={checkingCode}>
                      تفعيل الكود وبدء الامتحان
                    </Button>
                  </form>
                )}

                <div className="space-y-3 rounded-2xl border border-navy-200 bg-white p-4">
                  <p className="text-sm font-bold text-navy-900">
                    {activeExam.access_code?.trim() ? '2) أو رفع إثبات اجتياز الدورة' : 'رفع إثبات اجتياز الدورة'}
                  </p>
                  <p className="text-[11px] text-navy-600">
                    ارفع صورة أو PDF يثبت إتمامك للدورة (سيُراجع الإثبات من الإدارة قبل اعتماد وإصدار الشهادة بعد نجاحك).
                  </p>
                  <FileInput
                    label="صورة / ملف إثبات اجتياز الدورة"
                    accept="image/*,application/pdf"
                    file={proofUnlockFiles[activeExam.id] ?? null}
                    onChange={(f) => setProofUnlockFiles((prev) => ({ ...prev, [activeExam.id]: f }))}
                  />
                  <Button
                    type="button"
                    variant="primary"
                    className="w-full"
                    disabled={!proofUnlockFiles[activeExam.id]}
                    onClick={() => {
                      if (!proofUnlockFiles[activeExam.id]) return
                      setProofUnlockedExamIds((prev) => [...prev, activeExam.id])
                    }}
                  >
                    <FileCheck2 className="h-4 w-4" />
                    متابعة للامتحان بالإثبات
                  </Button>
                </div>
              </div>

              {activeExam.course_id && (
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gold-200 pt-3 text-xs">
                  <span className="text-navy-700">هل تفضل الاشتراك في الدورة مباشرة؟</span>
                  <ButtonLink to={`/courses/${activeExam.course_id}`} size="sm" variant="outline">
                    عرض تفاصيل الدورة
                  </ButtonLink>
                </div>
              )}
            </div>
          ) : !isExamUnlocked ? (
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!activeExam || checkingCode) return
                setCheckingCode(true)
                setAccessCodeErr('')
                try {
                  const { data: ok, error: rpcErr } = await supabase.rpc('verify_exam_access_code', {
                    p_exam_id: activeExam.id,
                    p_code: accessCodeInput.trim(),
                  })
                  if (rpcErr) throw rpcErr
                  if (ok) {
                    setUnlockedExamIds((prev) => [...prev, activeExam.id])
                    setAccessCodeErr('')
                  } else {
                    setAccessCodeErr('كود الدخول غير صحيح — تأكد من الكود الذي استلمته من المدرب في نهاية السيشن.')
                  }
                } catch {
                  const entered = accessCodeInput.trim().toLowerCase()
                  const expected = (activeExam.access_code || '').trim().toLowerCase()
                  if (entered && entered === expected) {
                    setUnlockedExamIds((prev) => [...prev, activeExam.id])
                  } else {
                    setAccessCodeErr('كود الدخول غير صحيح — تأكد من الكود الذي استلمته من المدرب في نهاية السيشن.')
                  }
                } finally {
                  setCheckingCode(false)
                }
              }}
              className="space-y-4 rounded-2xl border-2 border-gold-300 bg-gold-50/50 p-5"
            >
              <div className="flex items-center gap-2 text-navy-950 font-bold">
                <Lock className="h-5 w-5 text-gold-600" />
                <span>هذا الامتحان محمي بكود دخول (كلمة سر)</span>
              </div>
              <p className="text-xs text-navy-700">
                أدخل كود الدخول الذي يسلّمه لك المحاضر في نهاية السيشن الأخير لفتح أسئلة الامتحان وبدء التايمر.
              </p>
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex-1 min-w-[200px]">
                  <Input
                    label="كود دخول الامتحان"
                    required
                    dir="ltr"
                    placeholder="أدخل الكود هنا..."
                    value={accessCodeInput}
                    onChange={(e) => setAccessCodeInput(e.target.value)}
                  />
                </div>
                <Button type="submit" variant="gold" loading={checkingCode}>
                  فتح الامتحان
                </Button>
              </div>
              {accessCodeErr && <p className="text-xs font-bold text-rose-600">{accessCodeErr}</p>}
            </form>
          ) : questions.length === 0 ? (
            <p className="text-sm text-navy-500">لم تُضف أسئلة لهذا الاختبار بعد.</p>
          ) : (
            <div className="space-y-4">
              {questions.map((q, idx) => (
                <div key={q.id} className="space-y-2 rounded-xl bg-navy-50/50 p-4">
                  <p className="text-sm font-bold text-navy-900">
                    {idx + 1}. {q.question_ar}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, optIdx) => (
                      <label
                        key={optIdx}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border p-2.5 text-xs font-medium transition-colors ${
                          answers[q.id] === optIdx
                            ? 'border-navy-700 bg-navy-100 text-navy-950'
                            : 'border-navy-100 bg-white text-navy-800 hover:bg-navy-50'
                        }`}
                      >
                        <input
                          type="radio"
                          name={q.id}
                          checked={answers[q.id] === optIdx}
                          onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))}
                        />
                        <span>{opt}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
              <Button variant="gold" size="lg" loading={submitAttempt.isPending} onClick={handleSubmitExam}>
                تسليم الإجابات
              </Button>
            </div>
          )}
        </Card>
      )}

      {/* 4 Cinematic Interactive Portals (with Pinned Special Event Certificate) */}
      {!activeExam && (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {[
            {
              key: 'special_event' as const,
              title: 'شهادة الحدث الخاص',
              subtitle: specialEventTitle,
              count: 'حصري للحدث فقط',
              icon: Sparkles,
              accent: 'from-gold-500 via-amber-400 to-rose-500',
            },
            {
              key: 'international' as const,
              title: 'الشهادات والامتحانات الدولية',
              subtitle: 'مسارات Google و Amazon المعتمدة ورفع شهاداتك الدولية',
              count: `${internationalExams.length} مسار متاح`,
              icon: Globe2,
              accent: 'from-sky-400 via-gold-400 to-navy-600',
            },
            {
              key: 'academy' as const,
              title: 'الاختبارات والشهادات المتاحة',
              subtitle: 'اختبارات الدورات والمسابقات المعتمدة بالأكاديمية',
              count: `${academyExams.length} اختبار متاح`,
              icon: GraduationCap,
              accent: 'from-gold-400 via-amber-300 to-navy-600',
            },
            {
              key: 'my_certs' as const,
              title: 'شهاداتي',
              subtitle: 'عرض وتحميل شهاداتك الصادرة ورمز QR وسداد الرسوم',
              count: `${myCerts.length} شهادة`,
              icon: Award,
              accent: 'from-emerald-400 via-gold-400 to-navy-600',
            },
          ].map((portal) => {
            const Icon = portal.icon
            return (
              <motion.button
                key={portal.key}
                type="button"
                data-mascot-mood={portal.key === 'international' ? 'amazed' : portal.key === 'academy' ? 'casual' : 'idle'}
                data-mascot-text={
                  portal.key === 'international'
                    ? 'واو! شهادات دولية عالمية 🤩🔥'
                    : portal.key === 'academy'
                      ? 'يلا نختبر مستوانا! 😎'
                      : ''
                }
                whileHover={{ y: -6, scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                onClick={() => setActivePortal(portal.key)}
                className="group relative overflow-hidden rounded-3xl p-[2px] text-right shadow-md transition-shadow duration-300 hover:shadow-[0_18px_45px_-12px_rgba(246,188,51,0.45)]"
              >
                {/* Animated Glowing Edge Aura */}
                <span
                  aria-hidden="true"
                  className={`absolute inset-0 bg-gradient-to-br ${portal.accent} opacity-35 transition-opacity duration-300 group-hover:opacity-100`}
                />
                <div className="relative flex h-full flex-col justify-between gap-5 rounded-[22px] bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 p-6 text-white">
                  {/* Sweeping Light Sheen */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-20 -right-20 h-44 w-44 rounded-full bg-gold-400/15 blur-2xl transition-transform duration-500 group-hover:scale-150"
                  />
                  <div className="relative flex items-start justify-between gap-3">
                    <div className="rounded-2xl border border-gold-400/30 bg-white/10 p-3 text-gold-300 transition-transform duration-300 group-hover:scale-110 group-hover:border-gold-300">
                      <Icon className="h-6 w-6" />
                    </div>
                    <span className="rounded-full border border-gold-400/40 bg-gold-400/15 px-3 py-1 text-xs font-bold text-gold-200">
                      {portal.count}
                    </span>
                  </div>
                  <div className="relative space-y-1.5">
                    <h2 className="text-lg font-bold text-white transition-colors group-hover:text-gold-300">
                      {portal.title}
                    </h2>
                    <p className="text-xs leading-relaxed text-navy-200">{portal.subtitle}</p>
                  </div>
                  <div className="relative flex items-center gap-1.5 text-xs font-bold text-gold-300">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>اضغط للدخول</span>
                  </div>
                </div>
              </motion.button>
            )
          })}
        </div>
      )}

      {/* Portal Modal */}
      <AnimatePresence>
        {activePortal && !activeExam && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setActivePortal(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/65 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 16 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] w-full max-w-4xl space-y-5 overflow-y-auto rounded-3xl border border-gold-300/60 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-navy-100 pb-3">
                <h2 className="text-xl font-bold text-navy-950">
                  {activePortal === 'special_event'
                    ? `شهادة الحدث الخاص: ${specialEventTitle}`
                    : activePortal === 'international'
                      ? 'الشهادات والامتحانات الدولية'
                      : activePortal === 'academy'
                        ? 'الاختبارات والشهادات المتاحة'
                        : 'شهاداتي'}
                </h2>
                <button
                  type="button"
                  aria-label="إغلاق"
                  onClick={() => setActivePortal(null)}
                  className="rounded-xl p-1.5 text-navy-500 hover:bg-navy-50 hover:text-navy-900"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {msg && <p className="rounded-xl bg-emerald-50 p-3 text-xs font-bold text-emerald-800">{msg}</p>}
              {err && <p className="rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-700">{err}</p>}

              {activePortal === 'special_event' ? (
                <div className="space-y-4">
                  <div className="rounded-2xl border-2 border-gold-400 bg-gradient-to-l from-navy-950 via-navy-900 to-navy-950 p-5 text-white space-y-3">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-400/20 px-3 py-1 text-xs font-extrabold text-gold-300">
                      <Sparkles className="h-3.5 w-3.5" />
                      حدث أساسي حصري — اشتراكات ChatGPT و Canva Pro وسحب Cloud للحدث فقط
                    </span>
                    <h3 className="text-lg font-extrabold text-gold-300">
                      {specialEventTitle}
                    </h3>
                    <p className="text-xs leading-relaxed text-navy-100 sm:text-sm">
                      {site?.special_event_subtitle ||
                        'اشترك في الحدث الخاص فقط لتحصل على اشتراك ChatGPT لمدة شهر + تفعيل Canva Pro على إيميلك + سحب Cloud AI لـ 3 فائزين. (هذه المزايا حصرية للحدث الخاص فقط ولا تشملها أي امتحانات أخرى).'}
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      {(() => {
                        const eventHref =
                          safeUrl(site?.special_event_url) ||
                          (specialCourse ? `/courses/${specialCourse.id}` : '/courses')
                        return !isInternalUrl(eventHref) ? (
                          <a
                            href={eventHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-10 items-center justify-center rounded-xl bg-gold-500 px-4 text-sm font-bold text-navy-950 hover:bg-gold-400"
                          >
                            الانتقال للاشتراك في الحدث الخاص
                          </a>
                        ) : (
                          <ButtonLink to={eventHref} variant="gold" onClick={() => setActivePortal(null)}>
                            الانتقال للاشتراك في الحدث الخاص
                          </ButtonLink>
                        )
                      })()}
                      {specialCourse?.require_invite_code && (
                        <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/60 bg-amber-500/20 px-3 py-2 text-[11px] font-extrabold text-amber-200">
                          <KeyRound className="h-3.5 w-3.5 shrink-0" />
                          لكي يتم تفعيل الاشتراك يجب إدخال كود الدعوة (من ليدر الدفعة)
                        </span>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        className="border-white/30 bg-white/10 text-white hover:bg-white/20"
                        onClick={() => setActivePortal('academy')}
                      >
                        عرض اختبارات الأكاديمية
                      </Button>
                    </div>
                  </div>
                </div>
              ) : activePortal === 'my_certs' ? (
                !user ? (
                  <div className="space-y-4 py-6 text-center">
                    <Lock className="mx-auto h-9 w-9 text-gold-600" />
                    <p className="text-sm font-semibold text-navy-700">
                      سجّل الدخول لعرض شهاداتك المعتمدة برمز QR وتحميلها PDF أو إضافتها إلى LinkedIn.
                    </p>
                    <div className="flex justify-center gap-3">
                      <ButtonLink to="/signin" variant="primary">تسجيل الدخول</ButtonLink>
                      <ButtonLink to="/signup" variant="gold">إنشاء حساب طالب</ButtonLink>
                    </div>
                  </div>
                ) : myCerts.length === 0 ? (
                  <EmptyState title="لم تصدر لك شهادات بعد" />
                ) : (
                  <div className="space-y-6">
                    {myCerts.map((cert) => {
                      const examScore = getBestAttemptScore(attempts, cert.exam_id)
                      return (
                        <div key={cert.id} className="space-y-2">
                          {examScore !== null && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold-200 bg-gold-50/70 px-3 py-1.5 text-xs font-bold text-navy-900">
                              <span>{cert.title_ar}</span>
                              <span className="rounded-lg bg-emerald-100 px-2.5 py-0.5 text-emerald-800">
                                نتيجتك في الامتحان: {examScore}%
                              </span>
                            </div>
                          )}
                          <CertificateCard cert={cert} />
                        </div>
                      )
                    })}
                  </div>
                )
              ) : (
                (() => {
                  const baseList = activePortal === 'international' ? internationalExams : academyExams
                  const list =
                    activePortal === 'international' && intlProviderFilter !== 'all'
                      ? baseList.filter((ex) => {
                          const p = `${ex.external_provider} ${ex.title_ar}`.toLowerCase()
                          if (intlProviderFilter === 'microsoft') return p.includes('microsoft') || p.includes('مايكروسوفت')
                          if (intlProviderFilter === 'google') return p.includes('google') || p.includes('جوجل')
                          if (intlProviderFilter === 'amazon') return p.includes('amazon') || p.includes('aws') || p.includes('أمازون')
                          return true
                        })
                      : baseList

                  return (
                    <div className="space-y-4">
                      <div className="rounded-2xl border border-amber-300 bg-amber-50/80 px-4 py-2.5 text-xs font-bold text-amber-950">
                        ملاحظة: هذه الامتحانات تمنح الشهادة المعتمدة فقط ولا تشمل اشتراكات ChatGPT أو Canva Pro (تلك الهدايا والاشتراكات حصرية فقط للمشتركين في الحدث الخاص).
                      </div>
                      {activePortal === 'international' && (
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-gold-400 bg-gold-50/90 p-3.5 text-xs text-navy-950">
                            <div className="space-y-0.5">
                              <p className="font-extrabold text-sm">
                                🎁 عرض الشهادات الدولية (2 + 1 مجاناً) — عبر كل الأقسام!
                              </p>
                              <p className="text-navy-700">
                                اطلب أي شهادتين دوليتين (حتى من أقسام مختلفة مثل Microsoft + Google أو Amazon) واحصل على الشهادة الثالثة مجاناً!
                              </p>
                            </div>
                            {user && (
                              <span
                                className={`rounded-xl px-3 py-1.5 text-xs font-extrabold ${
                                  isThirdIntlFree
                                    ? 'bg-emerald-600 text-white animate-pulse'
                                    : 'bg-navy-950 text-gold-300'
                                }`}
                              >
                                {isThirdIntlFree
                                  ? '🎉 شهادتك الدولية القادمة مجانية الآن!'
                                  : `رصيدك المدفوع: ${paidIntlCount} • متبقي ${remainingForFree} للمجانية`}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap gap-2 rounded-2xl border border-navy-100 bg-navy-50/50 p-3">
                          {[
                            { id: 'all' as const, label: `جميع الشهادات (${internationalExams.length})` },
                            { id: 'microsoft' as const, label: 'شهادات Microsoft' },
                            { id: 'google' as const, label: 'شهادات Google' },
                            { id: 'amazon' as const, label: 'شهادات Amazon (AWS)' },
                          ].map((tab) => (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setIntlProviderFilter(tab.id)}
                              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition ${
                                intlProviderFilter === tab.id
                                  ? 'bg-navy-950 text-gold-300 shadow-xs'
                                  : 'bg-white text-navy-800 border border-navy-200 hover:border-gold-400'
                              }`}
                            >
                              {tab.label}
                            </button>
                          ))}
                            </div>
                          </div>
                        )}

                      {isLoading ? (
                        <p className="text-sm text-navy-500">جاري التحميل...</p>
                      ) : list.length === 0 ? (
                        <EmptyState
                          title={
                            intlProviderFilter === 'amazon'
                              ? 'شهادات Amazon (AWS) — قريباً قيد الإضافة'
                              : 'لا توجد اختبارات منشورة في هذا القسم حالياً'
                          }
                        />
                      ) : (
                        <div className="grid gap-4 md:grid-cols-2">
                      {list.map((exam) => {
                        const extUrl = safeUrl(exam.external_url)
                        const passedBefore = attempts.some((a) => a.exam_id === exam.id && a.passed)
                        const eff = getEffectiveCertFee(exam, new Date(nowTick))
                        const promoRemaining = eff.isPromoActive ? formatPromoRemaining(eff.endsAt) : null
                        const cover = publicMediaUrl(exam.certificate_sample_path)
                        return (
                          <Card
                            key={exam.id}
                            data-mascot-mood={
                              exam.exam_kind === 'international_prep' || eff.fee > 0 ? 'amazed' : 'casual'
                            }
                            data-mascot-text={
                              exam.exam_kind === 'international_prep' || eff.fee > 0
                                ? 'واو! امتحان وشهادة قوية جداً 🤩🔥'
                                : 'مجاني؟ ده سهل أوي 😎'
                            }
                            className="group relative flex flex-col justify-between gap-4 border-navy-100 transition-all duration-300 hover:-translate-y-1 hover:border-gold-400 hover:shadow-[0_14px_32px_-12px_rgba(246,188,51,0.4)]"
                          >
                            <div className="space-y-2">
                              {cover && (
                                <img
                                  src={cover}
                                  alt={exam.title_ar}
                                  className="max-h-52 w-full rounded-xl bg-navy-950/5 object-contain"
                                />
                              )}
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <Pill tone={exam.exam_kind === 'international_prep' ? 'gold' : 'neutral'}>
                                  {exam.exam_kind === 'international_prep'
                                    ? `شهادة دولية: ${exam.external_provider}`
                                    : 'اختبار الأكاديمية'}
                                </Pill>
                                {exam.exam_kind !== 'international_prep' && (
                                  <Pill
                                    tone={
                                      exam.access_mode === 'open'
                                        ? 'approved'
                                        : exam.access_mode === 'code_or_proof'
                                          ? 'gold'
                                          : 'neutral'
                                    }
                                  >
                                    {exam.access_mode === 'open'
                                      ? 'متاح للجميع'
                                      : exam.access_mode === 'code_or_proof'
                                        ? 'بكود أو إثبات لغير المسجلين'
                                        : 'حصري لطلاب الدورة بعد إتمامها'}
                                  </Pill>
                                )}
                                {passedBefore && (
                                  <Pill tone="approved">
                                    <CheckCircle2 className="h-3 w-3" />
                                    ناجح
                                  </Pill>
                                )}
                              </div>

                              {eff.isPromoActive && (
                                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-bold text-rose-800">
                                  <span>🔥 {exam.promo_label_ar || 'عرض محدود على الشهادة'}</span>
                                  {promoRemaining && <span>ينتهي خلال: {promoRemaining}</span>}
                                </div>
                              )}

                              <h3 className="text-base font-bold text-navy-950 transition-colors group-hover:text-navy-700">
                                {exam.title_ar}
                              </h3>
                              {exam.description_ar && (
                                <div className="space-y-1">
                                  <p
                                    className={`text-xs leading-relaxed text-navy-600 whitespace-pre-line ${
                                      expandedDescIds[exam.id] ? '' : 'line-clamp-2'
                                    }`}
                                  >
                                    {exam.description_ar}
                                  </p>
                                  {exam.description_ar.length > 90 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setExpandedDescIds((prev) => ({
                                          ...prev,
                                          [exam.id]: !prev[exam.id],
                                        }))
                                      }
                                      className="text-[11px] font-bold text-gold-700 hover:underline"
                                    >
                                      {expandedDescIds[exam.id] ? 'إخفاء التفاصيل ▴' : 'قراءة المزيد ▾'}
                                    </button>
                                  )}
                                </div>
                              )}
                              <p className="text-xs text-navy-500">
                                رسوم الشهادة:{' '}
                                {exam.exam_kind === 'international_prep' && isThirdIntlFree && eff.fee > 0 ? (
                                  <>
                                    <span className="text-navy-400 line-through">{formatEgp(eff.fee)}</span>{' '}
                                    <strong className="text-emerald-700">مجاناً الآن! (عرض 2 + 1)</strong>
                                  </>
                                ) : eff.isPromoActive ? (
                                  <>
                                    <span className="text-navy-400 line-through">{formatEgp(eff.originalFee)}</span>{' '}
                                    <strong className="text-emerald-700">
                                      {eff.fee > 0 ? formatEgp(eff.fee) : 'مجانية الآن!'}
                                    </strong>
                                  </>
                                ) : (
                                  <strong>{eff.fee > 0 ? formatEgp(eff.fee) : 'مجانية'}</strong>
                                )}{' '}
                                • المكافأة: <strong>{exam.points_reward} نقطة</strong>
                                {exam.duration_minutes > 0 ? ` • المدة: ${exam.duration_minutes} د` : ''}
                              </p>
                              <p className="text-[11px] text-navy-400">{exam.certificate_rights_ar}</p>
                            </div>

                            {exam.exam_kind === 'international_prep' ? (
                              <div className="space-y-3 border-t border-navy-50 pt-3">
                                {extUrl && (
                                  <a
                                    href={extUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-gold-400 via-amber-300 to-gold-400 px-5 py-3 text-sm font-extrabold text-navy-950 shadow-[0_0_24px_rgba(246,188,51,0.55)] ring-2 ring-gold-300/80 transition hover:scale-[1.01] hover:shadow-[0_0_32px_rgba(246,188,51,0.8)]"
                                  >
                                    <ExternalLink className="h-4 w-4" />
                                    ابدأ الامتحان الآن على منصة {exam.external_provider}
                                  </a>
                                )}

                                {(() => {
                                  const t = exam.title_ar.toLowerCase()
                                  const p = (exam.external_provider ?? '').toLowerCase()
                                  const guideImg = p.includes('google')
                                    ? t.includes('تحليلات') || t.includes('analytics')
                                      ? '/exam-guides/skillshop-analytics.png'
                                      : '/exam-guides/skillshop-marketing.png'
                                    : null
                                  return (
                                    <div className="space-y-2 rounded-xl border border-navy-100 bg-navy-50/60 p-3 text-xs text-navy-700">
                                      <p className="font-bold text-navy-900">
                                        خطوات الامتحان واستلام شهادة الأكاديمية:
                                      </p>
                                      <p>
                                        1) اضغط على الزر المضيء أعلاه وسجّل الدخول{' '}
                                        {p.includes('google') ? 'بحساب Gmail الخاص بك' : 'بحسابك على المنصة'}.
                                      </p>
                                      {p.includes('google') && (
                                        <div className="rounded-lg border border-sky-200 bg-sky-50/80 p-2 text-[11px] text-sky-950 space-y-1">
                                          <p>
                                            <strong>لو طلب منك بيانات الشركة (Skillshop):</strong> في خانة{' '}
                                            <code dir="ltr">Company Name</code> اكتب <strong>EPT Academy</strong>، وفي خانة{' '}
                                            <code dir="ltr">Company Email</code> اكتب <strong>نفس إيميل الـ Gmail الخاص بك</strong>.
                                          </p>
                                          <p className="text-sky-800">
                                            لو ظهرت شاشة بيضاء عند الحفظ: افتح المنصة في متصفح Chrome/Edge العادي (خارج متصفح التطبيقات) واسمح بالكوكيز ثم أعد المحاولة.
                                          </p>
                                        </div>
                                      )}
                                      {guideImg && (
                                        <div className="space-y-1.5 rounded-lg border border-gold-300/70 bg-white p-2">
                                          <p className="text-[11px] font-bold text-navy-800">
                                            هذا شكل البطاقة التي تضغط عليها داخل المنصة للدخول للامتحان:
                                          </p>
                                          <img
                                            src={guideImg}
                                            alt="شكل بطاقة الامتحان داخل Skillshop"
                                            className="max-h-36 w-full rounded-lg border border-navy-100 object-contain"
                                          />
                                        </div>
                                      )}
                                      <p>
                                        2) بعد اجتياز الامتحان واستلام شهادتك الدولية، ارفعها بالأسفل لتحصل فوراً على
                                        شهادة الأكاديمية المعتمدة.
                                      </p>
                                    </div>
                                  )
                                })()}

                                {!user ? (
                                  <div className="flex flex-wrap gap-2 pt-1">
                                    <ButtonLink to="/signin" size="sm" variant="primary">
                                      سجّل الدخول لرفع الشهادة
                                    </ButtonLink>
                                    <ButtonLink to="/signup" size="sm" variant="gold">
                                      إنشاء حساب
                                    </ButtonLink>
                                  </div>
                                ) : (
                                  <>
                                    <FileInput
                                      label={`ارفع صورة/PDF شهادة ${exam.external_provider || 'الامتحان'} بعد اجتيازها`}
                                      accept="image/*,application/pdf"
                                      file={proofFiles[exam.id] ?? null}
                                      onChange={(f) => setProofFiles((prev) => ({ ...prev, [exam.id]: f }))}
                                    />
                                    <Button
                                      size="sm"
                                      variant="gold"
                                      disabled={!proofFiles[exam.id]}
                                      loading={requestCert.isPending}
                                      onClick={() => handleRequestCertificate(exam, proofFiles[exam.id] ?? null)}
                                    >
                                      <FileCheck2 className="h-4 w-4" />
                                      إرسال الشهادة للحصول على شهادة الأكاديمية
                                    </Button>
                                  </>
                                )}
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-2 border-t border-navy-50 pt-3">
                                {user ? (() => {
                                  const access = evaluateExamAccess(exam)
                                  if (access.blockKind === 'enroll' && exam.course_id) {
                                    return (
                                      <ButtonLink to={`/courses/${exam.course_id}`} size="sm" variant="outline">
                                        <Lock className="h-3.5 w-3.5" />
                                        مطلوب الاشتراك وإتمام الدورة أولاً
                                      </ButtonLink>
                                    )
                                  }
                                  if (access.blockKind === 'payment_pending') {
                                    return (
                                      <ButtonLink
                                        to="/student/payments"
                                        size="sm"
                                        variant="outline"
                                        className="border-amber-400 text-amber-800 hover:bg-amber-50"
                                      >
                                        <Clock className="h-3.5 w-3.5" />
                                        إيصال السداد قيد مراجعة الإدارة — سيُفتح الامتحان فور التأكيد
                                      </ButtonLink>
                                    )
                                  }
                                  if (access.blockKind === 'payment' && exam.course_id) {
                                    return (
                                      <ButtonLink
                                        to={`/student/pay?courseId=${exam.course_id}&amount=${access.remainingFee}`}
                                        size="sm"
                                        variant="gold"
                                      >
                                        <Lock className="h-3.5 w-3.5" />
                                        عليك رسوم متبقية ({formatEgp(access.remainingFee)}) — سدد لفتح الامتحان
                                      </ButtonLink>
                                    )
                                  }
                                  if (access.blockKind === 'lessons') {
                                    return (
                                      <ButtonLink to="/student/courses" size="sm" variant="outline">
                                        <Lock className="h-3.5 w-3.5" />
                                        أكمل دروس الدورة أولاً ({access.doneLessons}/{access.totalLessons})
                                      </ButtonLink>
                                    )
                                  }
                                  return (
                                    <Button
                                      size="sm"
                                      variant={access.needsCodeOrProof ? 'gold' : 'primary'}
                                      onClick={() => {
                                        setActivePortal(null)
                                        setActiveExam(exam)
                                        setResult(null)
                                        setAnswers({})
                                      }}
                                    >
                                      {access.needsCodeOrProof && <KeyRound className="h-3.5 w-3.5" />}
                                      {access.needsCodeOrProof ? 'دخول بكود أو إثبات اجتياز' : 'بدء الاختبار'}
                                    </Button>
                                  )
                                })() : (
                                  <ButtonLink to="/signup" size="sm" variant="gold">
                                    سجّل الآن لبدء الاختبار
                                  </ButtonLink>
                                )}
                                {passedBefore &&
                                  (() => {
                                    const existing = myCerts.find((c) => c.exam_id === exam.id && c.status !== 'rejected')
                                    if (!existing) {
                                      return (
                                        <Button
                                          size="sm"
                                          variant="gold"
                                          loading={requestCert.isPending}
                                          onClick={() => handleRequestCertificate(exam)}
                                        >
                                          طلب الشهادة
                                        </Button>
                                      )
                                    }
                                    return (
                                      <span className="rounded-lg bg-navy-50 px-2.5 py-1 text-xs font-semibold text-navy-700">
                                        {existing.status === 'issued'
                                          ? 'تم إصدار الشهادة ✓'
                                          : existing.status === 'pending_review'
                                            ? 'الشهادة قيد المراجعة'
                                            : 'بانتظار سداد الرسوم'}
                                      </span>
                                    )
                                  })()}
                              </div>
                            )}
                          </Card>
                        )
                      })}
                        </div>
                      )}
                    </div>
                  )
                })()
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
