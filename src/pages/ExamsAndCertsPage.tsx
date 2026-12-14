import { useCallback, useEffect, useRef, useState } from 'react'
import { Award, CheckCircle2, Clock, ExternalLink, FileCheck2, Lock } from 'lucide-react'
import { CertificateCard } from '@/components/CertificateCard'
import { Pill } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { FileInput } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import {
  deduplicateStudentCerts,
  useExamQuestions,
  useMyAttempts,
  useMyCertificates,
  usePublishedExams,
  useRequestCertificate,
  useSubmitExamAttempt,
} from '@/features/exams/useExams'
import { formatEgp, getErrorMessage, safeUrl } from '@/lib/utils'
import type { Exam } from '@/types/db'

export function ExamsAndCertsPage() {
  const { user, profile } = useAuth()
  const { data: exams = [], isLoading } = usePublishedExams(Boolean(user))
  const { data: rawMyCerts = [] } = useMyCertificates(user?.id)
  const myCerts = deduplicateStudentCerts(rawMyCerts)
  const { data: attempts = [] } = useMyAttempts(user?.id)

  const [activeExam, setActiveExam] = useState<Exam | null>(null)
  const { data: questions = [] } = useExamQuestions(activeExam?.id)
  const submitAttempt = useSubmitExamAttempt()
  const requestCert = useRequestCertificate()

  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [result, setResult] = useState<{ score: number; passed: boolean; correct: number; total: number } | null>(null)
  const [proofFile, setProofFile] = useState<File | null>(null)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null)
  const autoSubmittedRef = useRef(false)

  const handleSubmitExam = useCallback(async () => {
    if (!activeExam) return
    setErr('')
    try {
      const res = await submitAttempt.mutateAsync({ examId: activeExam.id, answers })
      setResult(res)
    } catch (e) {
      setErr(getErrorMessage(e, 'تعذر إرسال الإجابات'))
    }
  }, [activeExam, answers, submitAttempt])

  useEffect(() => {
    autoSubmittedRef.current = false
    if (activeExam && activeExam.duration_minutes > 0 && !result) {
      setRemainingSeconds(activeExam.duration_minutes * 60)
    } else {
      setRemainingSeconds(null)
    }
  }, [activeExam?.id, activeExam?.duration_minutes, result])

  useEffect(() => {
    if (remainingSeconds === null || result) return
    if (remainingSeconds <= 0) {
      if (!autoSubmittedRef.current && questions.length > 0) {
        autoSubmittedRef.current = true
        setMsg('انتهى وقت الامتحان وتم تسليم إجاباتك تلقائياً.')
        void handleSubmitExam()
      }
      return
    }
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev !== null && prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [remainingSeconds, result, questions.length, handleSubmitExam])

  function formatCountdown(secs: number) {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  if (!user) {
    return (
      <Card className="mx-auto max-w-xl space-y-4 text-center py-10">
        <Lock className="mx-auto h-10 w-10 text-gold-600" />
        <h1 className="text-2xl font-bold text-navy-900">قسم الشهادات والامتحانات الدولية</h1>
        <p className="text-sm text-navy-600">
          للدخول إلى الامتحانات المعتمدة، ونماذج الشهادات، ومسار شهادات جوجل وأمازون، يرجى تسجيل الدخول أولاً.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <ButtonLink to="/signin" variant="primary">تسجيل الدخول</ButtonLink>
          <ButtonLink to="/signup" variant="gold">إنشاء حساب طالب</ButtonLink>
        </div>
      </Card>
    )
  }

  async function handleRequestCertificate(exam: Exam, file?: File | null) {
    if (!user) return
    setErr('')
    setMsg('')
    try {
      await requestCert.mutateAsync({
        studentId: user.id,
        exam,
        holderName: profile?.full_name || user.email || 'طالب بالأكاديمية',
        proofFile: file ?? null,
      })
      setProofFile(null)
      const isInstantFree = exam.certificate_fee_egp <= 0 && !exam.external_provider
      setMsg(
        isInstantFree
          ? 'تم إصدار شهادتك المجانية فوراً! يمكنك تحميلها PDF أو مشاركتها الآن من قسم شهاداتي أدناه.'
          : 'تم تسجيل طلب الشهادة بنجاح! يمكنك متابعة حالتها أسفل الصفحة.',
      )
    } catch (e) {
      setErr(getErrorMessage(e, 'تعذر طلب الشهادة'))
    }
  }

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
              <Button variant="outline" size="sm" onClick={() => { setActiveExam(null); setResult(null); setAnswers({}) }}>
                إغلاق
              </Button>
            </div>
          </div>

          {result ? (
            <div className={`space-y-3 rounded-2xl p-5 ${result.passed ? 'bg-emerald-50 text-emerald-950' : 'bg-rose-50 text-rose-950'}`}>
              <p className="text-lg font-bold">
                {result.passed ? 'مبروك! نجحت في الاختبار 🎉' : 'لم تصل لدرجة النجاح هذه المرة'}
              </p>
              <p className="text-sm">
                النتيجة: <strong>{result.score}%</strong> ({result.correct} من {result.total})
              </p>
              {result.passed && (() => {
                const existing = myCerts.find((c) => c.exam_id === activeExam.id && c.status !== 'rejected')
                if (existing) {
                  return (
                    <p className="text-xs font-bold text-emerald-800">
                      {existing.status === 'issued'
                        ? 'تم إصدار شهادتك بالفعل ✓ يمكنك تحميلها من قسم شهاداتي أدناه.'
                        : existing.status === 'pending_review'
                          ? 'تم إرسال طلب الشهادة وإيصال السداد — قيد مراجعة الإدارة.'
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

      {/* Available Exams */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-navy-900">الاختبارات والشهادات المتاحة</h2>
        {isLoading ? (
          <p className="text-sm text-navy-500">جاري التحميل...</p>
        ) : exams.length === 0 ? (
          <EmptyState title="لا توجد اختبارات منشورة حالياً" />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {exams.map((exam) => {
              const extUrl = safeUrl(exam.external_url)
              const passedBefore = attempts.some((a) => a.exam_id === exam.id && a.passed)
              return (
                <Card key={exam.id} className="flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Pill tone={exam.exam_kind === 'international_prep' ? 'gold' : 'neutral'}>
                        {exam.exam_kind === 'international_prep' ? `شهادة دولية: ${exam.external_provider}` : 'اختبار الأكاديمية'}
                      </Pill>
                      {passedBefore && (
                        <Pill tone="approved">
                          <CheckCircle2 className="h-3 w-3" />
                          ناجح
                        </Pill>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-navy-950">{exam.title_ar}</h3>
                    {exam.description_ar && <p className="text-xs text-navy-600">{exam.description_ar}</p>}
                    <p className="text-xs text-navy-500">
                      رسوم الشهادة: <strong>{exam.certificate_fee_egp > 0 ? formatEgp(exam.certificate_fee_egp) : 'مجانية'}</strong> • المكافأة: <strong>{exam.points_reward} نقطة</strong>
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
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-navy-700 underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          الانتقال إلى منصة الامتحان ({exam.external_provider})
                        </a>
                      )}
                      <FileInput
                        label="ارفع صورة/PDF شهادة Google أو Amazon بعد اجتيازها"
                        accept="image/*,application/pdf"
                        file={proofFile}
                        onChange={setProofFile}
                      />
                      <Button
                        size="sm"
                        variant="gold"
                        disabled={!proofFile}
                        loading={requestCert.isPending}
                        onClick={() => handleRequestCertificate(exam, proofFile)}
                      >
                        <FileCheck2 className="h-4 w-4" />
                        إرسال الشهادة للحصول على شهادة الأكاديمية
                      </Button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 border-t border-navy-50 pt-3">
                      <Button size="sm" variant="primary" onClick={() => { setActiveExam(exam); setResult(null); setAnswers({}) }}>
                        بدء الاختبار
                      </Button>
                      {passedBefore && (() => {
                        const existing = myCerts.find((c) => c.exam_id === exam.id && c.status !== 'rejected')
                        if (!existing) {
                          return (
                            <Button size="sm" variant="gold" loading={requestCert.isPending} onClick={() => handleRequestCertificate(exam)}>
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
                                : 'بانتظار سداد الرسوم (أدناه)'}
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
      </section>

      {/* My Certificates */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-gold-600" />
          <h2 className="text-xl font-bold text-navy-900">شهاداتي</h2>
        </div>
        {myCerts.length === 0 ? (
          <EmptyState title="لم تصدر لك شهادات بعد" />
        ) : (
          <div className="space-y-6">
            {myCerts.map((cert) => (
              <CertificateCard key={cert.id} cert={cert} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
