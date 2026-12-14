import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Checkbox, Input, Select, Textarea } from '@/components/ui/Input'
import { Table } from '@/components/ui/Table'
import { useAuth } from '@/features/auth/useAuth'
import { useCourses } from '@/features/courses/useCourses'
import {
  formatQuestionsForExport,
  parseBulkMcqQuestions,
  SAMPLE_MCQ_IMPORT_TEXT,
} from '@/features/exams/questionImportExport'
import {
  useAllExamsAdmin,
  useCertificatesAdmin,
  useDecideCertificate,
  useDeleteQuestion,
  useExamQuestions,
  useSaveExam,
  useSaveQuestion,
  useSaveQuestionsBulk,
} from '@/features/exams/useExams'
import { openReceipt } from '@/lib/storage'
import { formatEgp } from '@/lib/utils'
import type { Certificate, ExamKind } from '@/types/db'

export function AdminExamsCertsPage() {
  const { user, isAdmin } = useAuth()
  const { data: exams = [] } = useAllExamsAdmin()
  const { data: courses = [] } = useCourses(true)
  const { data: certs = [] } = useCertificatesAdmin()

  const saveExam = useSaveExam()
  const saveQuestion = useSaveQuestion()
  const saveQuestionsBulk = useSaveQuestionsBulk()
  const deleteQuestion = useDeleteQuestion()
  const decideCert = useDecideCertificate()

  // Exam form
  const [titleAr, setTitleAr] = useState('')
  const [descriptionAr, setDescriptionAr] = useState('')
  const [courseId, setCourseId] = useState('')
  const [examKind, setExamKind] = useState<ExamKind>('academy')
  const [extProvider, setExtProvider] = useState('')
  const [extUrl, setExtUrl] = useState('')
  const [certTitle, setCertTitle] = useState('')
  const [certFee, setCertFee] = useState('0')
  const [passingScore, setPassingScore] = useState('60')
  const [pointsReward, setPointsReward] = useState('30')
  const [isPublished, setIsPublished] = useState(true)

  // Question form
  const [selectedExamId, setSelectedExamId] = useState('')
  const { data: questions = [] } = useExamQuestions(selectedExamId || exams[0]?.id)
  const [qText, setQText] = useState('')
  const [opt0, setOpt0] = useState('')
  const [opt1, setOpt1] = useState('')
  const [opt2, setOpt2] = useState('')
  const [opt3, setOpt3] = useState('')
  const [correctIdx, setCorrectIdx] = useState('0')
  const [questionMode, setQuestionMode] = useState<'single' | 'bulk'>('bulk')
  const [bulkRawText, setBulkRawText] = useState('')
  const [bulkFeedback, setBulkFeedback] = useState('')

  const parsedBulk = useMemo(() => parseBulkMcqQuestions(bulkRawText), [bulkRawText])

  // Certificate template colors
  const [bgColor, setBgColor] = useState('#0B2C71')
  const [accentColor, setAccentColor] = useState('#F6BC33')

  async function handleCreateExam(e: FormEvent) {
    e.preventDefault()
    await saveExam.mutateAsync({
      title_ar: titleAr.trim(),
      description_ar: descriptionAr.trim(),
      course_id: courseId || null,
      exam_kind: examKind,
      external_provider: extProvider.trim(),
      external_url: extUrl.trim(),
      certificate_title_ar: certTitle.trim() || titleAr.trim(),
      certificate_fee_egp: Number(certFee) || 0,
      passing_score: Number(passingScore) || 60,
      points_reward: Number(pointsReward) || 30,
      is_published: isPublished,
      created_by: user?.id ?? null,
    })
    setTitleAr('')
    setDescriptionAr('')
    setCertTitle('')
    setExtProvider('')
    setExtUrl('')
  }

  async function handleAddQuestion(e: FormEvent) {
    e.preventDefault()
    const targetExam = selectedExamId || exams[0]?.id
    if (!targetExam) return
    const opts = [opt0, opt1, opt2, opt3].map((s) => s.trim()).filter(Boolean)
    if (opts.length < 2) return
    await saveQuestion.mutateAsync({
      exam_id: targetExam,
      question_ar: qText.trim(),
      options: opts,
      correct_index: Number(correctIdx) || 0,
      sort_order: questions.length + 1,
    })
    setQText('')
    setOpt0('')
    setOpt1('')
    setOpt2('')
    setOpt3('')
  }

  async function handleBulkImport() {
    const targetExam = selectedExamId || exams[0]?.id
    if (!targetExam || parsedBulk.questions.length === 0) return
    const baseOrder = questions.length + 1
    const count = await saveQuestionsBulk.mutateAsync(
      parsedBulk.questions.map((q, idx) => ({
        exam_id: targetExam,
        question_ar: q.question_ar,
        options: q.options,
        correct_index: q.correct_index,
        sort_order: baseOrder + idx,
      })),
    )
    setBulkRawText('')
    setBulkFeedback(`تم اعتماد وإضافة ${count} سؤال MCQ إلى الامتحان بنجاح.`)
  }

  function handleBulkFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setBulkRawText(reader.result)
        setBulkFeedback('')
      }
    }
    reader.readAsText(file, 'utf-8')
    e.target.value = ''
  }

  function handleExportQuestions(format: 'txt' | 'json') {
    if (questions.length === 0) return
    const exam = exams.find((ex) => ex.id === (selectedExamId || exams[0]?.id))
    const safeTitle = (exam?.title_ar || 'exam').replace(/[^\w\u0600-\u06FF-]+/g, '_')
    const content =
      format === 'json'
        ? JSON.stringify(
            questions.map((q) => ({
              question_ar: q.question_ar,
              options: q.options,
              correct_index: q.correct_index,
            })),
            null,
            2,
          )
        : formatQuestionsForExport(questions)
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${safeTitle}-questions.${format}`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-10">
      <h1 className="text-2xl font-bold text-navy-900">إدارة الامتحانات والشهادات</h1>

      {/* Create Exam */}
      <Card className="space-y-4">
        <h2 className="text-lg font-bold text-navy-900">إضافة اختبار أو شهادة دولية</h2>
        <form onSubmit={handleCreateExam} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="عنوان الاختبار" required value={titleAr} onChange={(e) => setTitleAr(e.target.value)} />
            <Select
              label="النوع"
              value={examKind}
              onChange={(e) => setExamKind(e.target.value as ExamKind)}
              options={[
                { value: 'academy', label: 'اختبار دورة بالأكاديمية' },
                { value: 'quiz', label: 'مسابقة / فزورة نقاط' },
                ...(isAdmin ? [{ value: 'international_prep', label: 'شهادة دولية (Google / Amazon)' }] : []),
              ]}
            />
            <Select
              label="الدورة المرتبطة (اختياري)"
              placeholder="بدون دورة محددة"
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              options={courses.map((c) => ({ value: c.id, label: c.title_ar }))}
            />
            {isAdmin && (
              <>
                <Input label="اسم الشهادة التي ستصدر" value={certTitle} onChange={(e) => setCertTitle(e.target.value)} />
                <Input label="رسوم الشهادة (ج.م — 0 للمجانية)" type="number" min="0" value={certFee} onChange={(e) => setCertFee(e.target.value)} dir="ltr" />
              </>
            )}
            <Input label="نقاط النجاح" type="number" min="0" value={pointsReward} onChange={(e) => setPointsReward(e.target.value)} dir="ltr" />
            <Input label="نسبة النجاح (%)" type="number" min="1" max="100" value={passingScore} onChange={(e) => setPassingScore(e.target.value)} dir="ltr" />
            {examKind === 'international_prep' && (
              <>
                <Input label="الجهة الدولية (مثل Google أو Amazon)" value={extProvider} onChange={(e) => setExtProvider(e.target.value)} />
                <Input label="رابط الامتحان المباشر" value={extUrl} onChange={(e) => setExtUrl(e.target.value)} dir="ltr" />
              </>
            )}
          </div>
          <Textarea label="الوصف" rows={2} value={descriptionAr} onChange={(e) => setDescriptionAr(e.target.value)} />
          <Checkbox label="منشور للطلاب" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
          <Button type="submit" loading={saveExam.isPending}>حفظ الاختبار</Button>
        </form>
      </Card>

      {/* Questions */}
      {exams.length > 0 && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-navy-900">بنك الأسئلة (MCQ)</h2>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant={questionMode === 'bulk' ? 'gold' : 'outline'}
                onClick={() => setQuestionMode('bulk')}
              >
                استيراد أسئلة جاهزة (دفعة واحدة)
              </Button>
              <Button
                type="button"
                size="sm"
                variant={questionMode === 'single' ? 'gold' : 'outline'}
                onClick={() => setQuestionMode('single')}
              >
                إضافة سؤال واحد
              </Button>
              {questions.length > 0 && (
                <>
                  <Button type="button" size="sm" variant="outline" onClick={() => handleExportQuestions('txt')}>
                    تصدير TXT
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => handleExportQuestions('json')}>
                    تصدير JSON
                  </Button>
                </>
              )}
            </div>
          </div>

          <Select
            label="اختر الاختبار"
            value={selectedExamId || exams[0]?.id || ''}
            onChange={(e) => {
              setSelectedExamId(e.target.value)
              setBulkFeedback('')
            }}
            options={exams.map((ex) => ({ value: ex.id, label: `${ex.title_ar}` }))}
          />

          {questionMode === 'bulk' ? (
            <div className="space-y-3 rounded-xl border border-gold-200 bg-gold-50/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-navy-900">الصق الأسئلة الجاهزة بالإجابة وسيتم اعتمادها تلقائياً</p>
                  <p className="text-xs text-navy-600">
                    يدعم: الصيغة النصية (`1. السؤال` + `A/B/C/D` أو `أ/ب/ج/د` + `الإجابة: B`) أو وضع `*` بجانب الإجابة الصحيحة، أو JSON، أو رفع ملف `.txt` / `.json`.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setBulkRawText(SAMPLE_MCQ_IMPORT_TEXT)
                      setBulkFeedback('')
                    }}
                  >
                    إدراج نموذج جاهز
                  </Button>
                  <label className="cursor-pointer rounded-xl border border-navy-200 bg-white px-3 py-1.5 text-xs font-semibold text-navy-800 hover:bg-navy-50">
                    رفع ملف أسئلة
                    <input type="file" accept=".txt,.json,.csv" className="hidden" onChange={handleBulkFileUpload} />
                  </label>
                </div>
              </div>

              <Textarea
                label="الأسئلة والاختيارات والإجابات"
                rows={8}
                placeholder={SAMPLE_MCQ_IMPORT_TEXT}
                value={bulkRawText}
                onChange={(e) => {
                  setBulkRawText(e.target.value)
                  setBulkFeedback('')
                }}
              />

              {bulkFeedback && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                  {bulkFeedback}
                </div>
              )}

              {parsedBulk.errors.length > 0 && (
                <div className="space-y-1 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  {parsedBulk.errors.map((err, i) => (
                    <p key={i}>• {err}</p>
                  ))}
                </div>
              )}

              {parsedBulk.questions.length > 0 && (
                <div className="space-y-2 rounded-xl border border-navy-100 bg-white p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-navy-900">
                      معاينة الأسئلة الجاهزة للاعتماد: {parsedBulk.questions.length} سؤال
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="gold"
                      loading={saveQuestionsBulk.isPending}
                      onClick={handleBulkImport}
                    >
                      اعتماد وإضافة {parsedBulk.questions.length} سؤال للامتحان
                    </Button>
                  </div>
                  <div className="max-h-60 space-y-2 overflow-y-auto pr-1 text-xs">
                    {parsedBulk.questions.map((pq, i) => (
                      <div key={i} className="rounded-lg border border-navy-100 bg-navy-50/40 p-2.5">
                        <p className="font-bold text-navy-900">
                          {i + 1}. {pq.question_ar}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {pq.options.map((opt, oIdx) => (
                            <span
                              key={oIdx}
                              className={
                                oIdx === pq.correct_index
                                  ? 'rounded-md bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800'
                                  : 'rounded-md bg-white px-2 py-0.5 text-navy-700'
                              }
                            >
                              {opt} {oIdx === pq.correct_index ? '✓' : ''}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleAddQuestion} className="space-y-3 rounded-xl bg-navy-50/60 p-4">
              <Input label="نص السؤال" required value={qText} onChange={(e) => setQText(e.target.value)} />
              <div className="grid gap-3 sm:grid-cols-2">
                <Input label="اختيار 1" required value={opt0} onChange={(e) => setOpt0(e.target.value)} />
                <Input label="اختيار 2" required value={opt1} onChange={(e) => setOpt1(e.target.value)} />
                <Input label="اختيار 3" value={opt2} onChange={(e) => setOpt2(e.target.value)} />
                <Input label="اختيار 4" value={opt3} onChange={(e) => setOpt3(e.target.value)} />
              </div>
              <Select
                label="الإجابة الصحيحة"
                value={correctIdx}
                onChange={(e) => setCorrectIdx(e.target.value)}
                options={[
                  { value: '0', label: 'الاختيار 1' },
                  { value: '1', label: 'الاختيار 2' },
                  { value: '2', label: 'الاختيار 3' },
                  { value: '3', label: 'الاختيار 4' },
                ]}
              />
              <Button type="submit" size="sm" variant="gold" loading={saveQuestion.isPending}>إضافة السؤال</Button>
            </form>
          )}

          <div className="space-y-2">
            {questions.map((q, idx) => (
              <div key={q.id} className="flex items-center justify-between gap-2 rounded-xl border border-navy-100 p-3 text-sm">
                <span>
                  <strong>{idx + 1}.</strong> {q.question_ar}
                </span>
                <Button size="sm" variant="danger" onClick={() => deleteQuestion.mutate(q.id)}>حذف</Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Certificates Review & Template Colors */}
      {isAdmin && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-bold text-navy-900">مراجعة وإصدار الشهادات</h2>
            <div className="flex items-center gap-3 text-xs">
              <label className="flex items-center gap-1.5">
                لون الخلفية
                <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} />
              </label>
              <label className="flex items-center gap-1.5">
                اللون الذهبي/الإطار
                <input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} />
              </label>
            </div>
          </div>

          <Table<Certificate>
            data={certs}
            getRowKey={(c) => c.id}
            columns={[
              { key: 'holder', header: 'الطالب', render: (c) => c.holder_name },
              { key: 'title', header: 'الشهادة', render: (c) => c.title_ar },
              { key: 'code', header: 'الكود', render: (c) => <span dir="ltr">{c.cert_code}</span> },
              { key: 'fee', header: 'الرسوم', render: (c) => (c.fee_egp > 0 ? formatEgp(c.fee_egp) : 'مجانية') },
              {
                key: 'proof',
                header: 'شهادة خارجية',
                render: (c) =>
                  c.external_proof_path ? (
                    <Button size="sm" variant="outline" onClick={() => openReceipt(c.external_proof_path!)}>
                      عرض
                    </Button>
                  ) : (
                    '—'
                  ),
              },
              {
                key: 'status',
                header: 'الحالة',
                render: (c) => (
                  <StatusBadge
                    status={c.status === 'issued' ? 'approved' : c.status === 'rejected' ? 'rejected' : 'pending'}
                    label={c.status === 'issued' ? 'صادرة' : c.status === 'pending_fee' ? 'بانتظار الرسوم' : 'قيد المراجعة'}
                  />
                ),
              },
              {
                key: 'actions',
                header: 'الإجراء',
                render: (c) =>
                  c.status !== 'issued' && (
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        onClick={() =>
                          decideCert.mutate({
                            id: c.id,
                            status: 'issued',
                            feePaid: true,
                            bgColor,
                            accentColor,
                          })
                        }
                      >
                        تأكيد الرسوم وإصدار
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => decideCert.mutate({ id: c.id, status: 'rejected' })}
                      >
                        رفض
                      </Button>
                    </div>
                  ),
              },
            ]}
          />
        </section>
      )}
    </div>
  )
}
