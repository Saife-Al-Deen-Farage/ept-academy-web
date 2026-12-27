import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { Award, BookOpen, ChevronDown, ChevronUp, Eye, EyeOff, FilePlus2, Lock, Mail, Palette, Pencil, Plus, RotateCcw, Shuffle, Sparkles, Trash2, Unlock, X } from 'lucide-react'
import { CertificateCard } from '@/components/CertificateCard'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Checkbox, FileInput, Input, Select, Textarea } from '@/components/ui/Input'
import { Table } from '@/components/ui/Table'
import { useAuth } from '@/features/auth/useAuth'
import { useCourses } from '@/features/courses/useCourses'
import {
  DEFAULT_CERT_LAYOUT,
  parseCertLayout,
  type CertificateLayoutConfig,
} from '@/features/exams/certificateTemplates'
import {
  AI_MCQ_PROMPT,
  formatQuestionsForExport,
  parseBulkMcqQuestions,
  SAMPLE_MCQ_IMPORT_TEXT,
  type ParsedMcqQuestion,
} from '@/features/exams/questionImportExport'
import {
  useAdminIssueManualCertificate,
  useAdminUpdateCertificate,
  useAllExamsAdmin,
  useBulkIssueCertificates,
  useCertificatesAdmin,
  useCertificateTemplates,
  useDecideCertificate,
  useDeleteCertificate,
  useDeleteCertificateTemplate,
  useDeleteExam,
  useDeleteQuestion,
  useDeleteQuestionsBulk,
  useExamQuestions,
  useSaveCertificateTemplate,
  useSaveExam,
  useSaveQuestion,
  useSaveQuestionsBulk,
  useShuffleSavedQuestions,
  useSwapQuestionOrder,
  useUpdateQuestion,
} from '@/features/exams/useExams'
import { useAllProfiles } from '@/features/profile/useProfile'
import { openReceipt, publicMediaUrl } from '@/lib/storage'
import { supabase } from '@/lib/supabase'
import { formatEgp, fromDateTimeLocal, toDateTimeLocal } from '@/lib/utils'
import type { Certificate, ExamAccessMode, ExamKind } from '@/types/db'

export function AdminExamsCertsPage() {
  const { user, isAdmin } = useAuth()
  const { data: exams = [] } = useAllExamsAdmin()
  const { data: courses = [] } = useCourses(true)
  const { data: certs = [] } = useCertificatesAdmin()
  const { data: templates = [] } = useCertificateTemplates()
  const { data: allProfiles = [] } = useAllProfiles(isAdmin)

  const saveExam = useSaveExam()
  const deleteExam = useDeleteExam()
  const saveQuestion = useSaveQuestion()
  const saveQuestionsBulk = useSaveQuestionsBulk()
  const shuffleSaved = useShuffleSavedQuestions()
  const updateQuestion = useUpdateQuestion()
  const swapQuestionOrder = useSwapQuestionOrder()
  const deleteQuestion = useDeleteQuestion()
  const deleteQuestionsBulk = useDeleteQuestionsBulk()
  const decideCert = useDecideCertificate()
  const deleteCert = useDeleteCertificate()
  const bulkIssueCerts = useBulkIssueCertificates()
  const issueManualCert = useAdminIssueManualCertificate()
  const updateCert = useAdminUpdateCertificate()
  const saveTemplate = useSaveCertificateTemplate()
  const deleteTemplate = useDeleteCertificateTemplate()

  // Active tab/section switcher (all collapsed by default until clicked)
  const [activeSection, setActiveSection] = useState<'exam' | 'questions' | 'designer' | 'certs' | null>(null)

  // Exam form
  const [editingExamId, setEditingExamId] = useState<string | null>(null)
  const [titleAr, setTitleAr] = useState('')
  const [descriptionAr, setDescriptionAr] = useState('')
  const [courseId, setCourseId] = useState('')
  const [examKind, setExamKind] = useState<ExamKind>('academy')
  const [extProvider, setExtProvider] = useState('')
  const [extUrl, setExtUrl] = useState('')
  const [certTitle, setCertTitle] = useState('')
  const [certFee, setCertFee] = useState('0')
  const [promoFee, setPromoFee] = useState('')
  const [promoLabel, setPromoLabel] = useState('')
  const [promoStartsAt, setPromoStartsAt] = useState('')
  const [promoEndsAt, setPromoEndsAt] = useState('')
  const [notifyStudents, setNotifyStudents] = useState(false)
  const [passingScore, setPassingScore] = useState('60')
  const [pointsReward, setPointsReward] = useState('30')
  const [durationMinutes, setDurationMinutes] = useState('0')
  const [examTrainingHours, setExamTrainingHours] = useState('')
  const [accessCode, setAccessCode] = useState('')
  const [accessMode, setAccessMode] = useState<ExamAccessMode>('open')
  const [examTemplateId, setExamTemplateId] = useState('')
  const [certAutoIssue, setCertAutoIssue] = useState(true)
  const [isPublished, setIsPublished] = useState(true)

  // Question form
  const [selectedExamId, setSelectedExamId] = useState('')
  const currentExam = exams.find((ex) => ex.id === (selectedExamId || exams[0]?.id))
  const [editDurationMinutes, setEditDurationMinutes] = useState('0')
  const [editExamTrainingHours, setEditExamTrainingHours] = useState('')
  const [editAccessCode, setEditAccessCode] = useState('')
  const [editAccessMode, setEditAccessMode] = useState<ExamAccessMode>('open')
  const [editExamTemplateId, setEditExamTemplateId] = useState('')
  const [durationSavedMsg, setDurationSavedMsg] = useState('')
  const { data: questions = [] } = useExamQuestions(selectedExamId || exams[0]?.id)

  useEffect(() => {
    setEditDurationMinutes(String(currentExam?.duration_minutes ?? 0))
    setEditExamTrainingHours(
      currentExam?.training_hours && currentExam.training_hours > 0 ? String(currentExam.training_hours) : '',
    )
    setEditAccessCode(currentExam?.access_code ?? '')
    setEditAccessMode(currentExam?.access_mode ?? (currentExam?.course_id ? 'course_completed_only' : 'open'))
    setEditExamTemplateId(currentExam?.template_id ?? '')
    setDurationSavedMsg('')
  }, [
    currentExam?.id,
    currentExam?.duration_minutes,
    currentExam?.training_hours,
    currentExam?.access_code,
    currentExam?.access_mode,
    currentExam?.course_id,
    currentExam?.template_id,
  ])
  const [qText, setQText] = useState('')
  const [opt0, setOpt0] = useState('')
  const [opt1, setOpt1] = useState('')
  const [opt2, setOpt2] = useState('')
  const [opt3, setOpt3] = useState('')
  const [correctIdx, setCorrectIdx] = useState('0')
  const [questionMode, setQuestionMode] = useState<'ai' | 'bulk' | 'single'>('ai')
  const [aiTopic, setAiTopic] = useState('')
  const [aiKeywords, setAiKeywords] = useState('')
  const [aiGradeYear, setAiGradeYear] = useState('')
  const [aiIntroInfo, setAiIntroInfo] = useState('')
  const [aiCount, setAiCount] = useState('25')
  const [aiDifficulty, setAiDifficulty] = useState('متنوع')
  const [aiLanguage, setAiLanguage] = useState('العربية')
  const [aiGenerating, setAiGenerating] = useState(false)
  const [aiProgress, setAiProgress] = useState<{ done: number; total: number } | null>(null)
  const [aiError, setAiError] = useState('')
  const [aiCustomPromptCopied, setAiCustomPromptCopied] = useState(false)
  const aiCancelRef = useRef(false)
  const bulkImportingRef = useRef(false)
  const [bulkRawText, setBulkRawText] = useState('')
  const [bulkFeedback, setBulkFeedback] = useState('')
  const [promptCopied, setPromptCopied] = useState(false)
  const [showAiPrompt, setShowAiPrompt] = useState(false)
  const [shuffleOnImport, setShuffleOnImport] = useState(false)
  const [showSavedQuestions, setShowSavedQuestions] = useState(false)
  const [draftQuestions, setDraftQuestions] = useState<ParsedMcqQuestion[]>([])
  const [editingDraftIdx, setEditingDraftIdx] = useState<number | null>(null)

  // Inline editing for saved questions
  const [editingSavedId, setEditingSavedId] = useState<string | null>(null)
  const [editQText, setEditQText] = useState('')
  const [editOpts, setEditOpts] = useState<string[]>([])
  const [editCorrectIdx, setEditCorrectIdx] = useState(0)

  const parsedBulk = useMemo(() => parseBulkMcqQuestions(bulkRawText), [bulkRawText])
  const duplicateQuestionIds = useMemo(() => {
    const seen = new Set<string>()
    const dupes: string[] = []
    for (const q of questions) {
      const key = q.question_ar.trim().toLowerCase()
      if (seen.has(key)) dupes.push(q.id)
      else seen.add(key)
    }
    return dupes
  }, [questions])

  useEffect(() => {
    setDraftQuestions(parsedBulk.questions)
    setEditingDraftIdx(null)
  }, [parsedBulk.questions])

  // Certificate template designer & bulk selection
  const [templatePickerTarget, setTemplatePickerTarget] = useState<'editor' | 'examForm' | 'currentExam' | null>(null)
  const [editingTemplateId, setEditingTemplateId] = useState<string>('')
  const [tplName, setTplName] = useState('التصميم الافتراضي للأكاديمية')
  const [tplBgFile, setTplBgFile] = useState<File | null>(null)
  const [tplExistingBgPath, setTplExistingBgPath] = useState<string | null>(null)
  const [tplLayout, setTplLayout] = useState<CertificateLayoutConfig>(DEFAULT_CERT_LAYOUT)
  const [tplIsDefault, setTplIsDefault] = useState(true)
  const [bgColor, setBgColor] = useState(() =>
    typeof window !== 'undefined' ? localStorage.getItem('ept_cert_bg') || '#0B2C71' : '#0B2C71',
  )
  const [accentColor, setAccentColor] = useState(() =>
    typeof window !== 'undefined' ? localStorage.getItem('ept_cert_accent') || '#F6BC33' : '#F6BC33',
  )
  const [designSavedMsg, setDesignSavedMsg] = useState('')
  const [unlockedFields, setUnlockedFields] = useState<Partial<Record<keyof CertificateLayoutConfig, boolean>>>({})
  const [selectedCertIds, setSelectedCertIds] = useState<string[]>([])
  const [viewStudentCert, setViewStudentCert] = useState<Certificate | null>(null)
  const [blockTargetCert, setBlockTargetCert] = useState<Certificate | null>(null)
  const [blockReasonText, setBlockReasonText] = useState('')

  // Manual certificate issuance modal state
  const [manualModalOpen, setManualModalOpen] = useState(false)
  const [manualStudentId, setManualStudentId] = useState('')
  const [manualHolderName, setManualHolderName] = useState('')
  const [manualTitleAr, setManualTitleAr] = useState('')
  const [manualTrainingHours, setManualTrainingHours] = useState('')
  const [manualTemplateId, setManualTemplateId] = useState('')
  const [manualProvider, setManualProvider] = useState('أكاديمية EPT')
  const [manualRights, setManualRights] = useState('')
  const [manualErr, setManualErr] = useState('')

  // Edit existing certificate modal state
  const [editCertTarget, setEditCertTarget] = useState<Certificate | null>(null)
  const [editCertHolderName, setEditCertHolderName] = useState('')
  const [editCertTitleAr, setEditCertTitleAr] = useState('')
  const [editCertHours, setEditCertHours] = useState('')
  const [editCertTemplateId, setEditCertTemplateId] = useState('')
  const [editCertRefreshSnapshot, setEditCertRefreshSnapshot] = useState(false)
  const [editCertErr, setEditCertErr] = useState('')

  const pendingCerts = useMemo(() => certs.filter((c) => c.status !== 'issued'), [certs])

  const previewBgDataUrl = useMemo(() => (tplBgFile ? URL.createObjectURL(tplBgFile) : null), [tplBgFile])

  function loadTemplateIntoEditor(id: string) {
    setEditingTemplateId(id)
    setTplBgFile(null)
    if (!id) {
      setTplName('تصميم شهادة جديد')
      setTplExistingBgPath(null)
      setTplLayout(DEFAULT_CERT_LAYOUT)
      setTplIsDefault(templates.length === 0)
      return
    }
    const found = templates.find((t) => t.id === id)
    if (!found) return
    setTplName(found.name_ar)
    setTplExistingBgPath(found.bg_image_path)
    setBgColor(found.bg_color)
    setAccentColor(found.accent_color)
    setTplLayout(parseCertLayout(found.layout))
    setTplIsDefault(found.is_default)
  }

  function resetExamForm() {
    setEditingExamId(null)
    setTitleAr('')
    setDescriptionAr('')
    setCourseId('')
    setExamKind('academy')
    setExtProvider('')
    setExtUrl('')
    setCertTitle('')
    setCertFee('0')
    setPromoFee('')
    setPromoLabel('')
    setPromoStartsAt('')
    setPromoEndsAt('')
    setNotifyStudents(false)
    setPassingScore('60')
    setPointsReward('30')
    setDurationMinutes('0')
    setExamTrainingHours('')
    setAccessCode('')
    setAccessMode('open')
    setExamTemplateId('')
    setCertAutoIssue(true)
    setIsPublished(true)
  }

  function startEditExam(exam: (typeof exams)[number]) {
    setEditingExamId(exam.id)
    setTitleAr(exam.title_ar)
    setDescriptionAr(exam.description_ar)
    setCourseId(exam.course_id ?? '')
    setExamKind(exam.exam_kind)
    setExtProvider(exam.external_provider)
    setExtUrl(exam.external_url)
    setCertTitle(exam.certificate_title_ar)
    setCertFee(String(exam.certificate_fee_egp))
    setPromoFee(exam.promo_fee_egp !== null && exam.promo_fee_egp !== undefined ? String(exam.promo_fee_egp) : '')
    setPromoLabel(exam.promo_label_ar ?? '')
    setPromoStartsAt(toDateTimeLocal(exam.promo_starts_at))
    setPromoEndsAt(toDateTimeLocal(exam.promo_ends_at))
    setNotifyStudents(false)
    setPassingScore(String(exam.passing_score))
    setPointsReward(String(exam.points_reward))
    setDurationMinutes(String(exam.duration_minutes))
    setExamTrainingHours(exam.training_hours && exam.training_hours > 0 ? String(exam.training_hours) : '')
    setAccessCode(exam.access_code ?? '')
    setAccessMode(exam.access_mode ?? (exam.course_id ? 'course_completed_only' : 'open'))
    setExamTemplateId(exam.template_id ?? '')
    setCertAutoIssue(exam.cert_auto_issue !== false)
    setIsPublished(exam.is_published)
    setActiveSection('exam')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  async function handleCreateExam(e: FormEvent) {
    e.preventDefault()
    await saveExam.mutateAsync({
      ...(editingExamId ? { id: editingExamId } : {}),
      title_ar: titleAr.trim(),
      description_ar: descriptionAr.trim(),
      course_id: courseId || null,
      exam_kind: examKind,
      external_provider: extProvider.trim(),
      external_url: extUrl.trim(),
      certificate_title_ar: certTitle.trim() || titleAr.trim(),
      certificate_fee_egp: Number(certFee) || 0,
      promo_fee_egp: promoFee.trim() !== '' ? Math.max(0, Number(promoFee) || 0) : null,
      promo_label_ar: promoLabel.trim(),
      promo_starts_at: fromDateTimeLocal(promoStartsAt),
      promo_ends_at: fromDateTimeLocal(promoEndsAt),
      passing_score: Number(passingScore) || 60,
      points_reward: Number(pointsReward) || 30,
      duration_minutes: Math.max(0, Number(durationMinutes) || 0),
      training_hours:
        examTrainingHours.trim() !== '' ? Math.max(0, Math.round(Number(examTrainingHours) || 0)) || null : null,
      access_code: accessCode.trim(),
      access_mode: accessMode,
      template_id: examTemplateId || null,
      cert_auto_issue: certAutoIssue,
      is_published: isPublished,
      ...(editingExamId ? {} : { created_by: user?.id ?? null }),
    })
    if (notifyStudents && promoFee.trim() !== '') {
      const pVal = Math.max(0, Number(promoFee) || 0)
      const origVal = Number(certFee) || 0
      const priceText = pVal === 0 ? 'مجانية لفترة محدودة!' : `${formatEgp(pVal)} بدلاً من ${formatEgp(origVal)}`
      await supabase.from('student_notices').insert({
        title_ar: `${promoLabel.trim() || 'عرض خاص على الشهادة'}: ${certTitle.trim() || titleAr.trim()}`,
        body_ar: `الرسوم الآن ${priceText}${promoEndsAt ? ` — ينتهي العرض في ${promoEndsAt.replace('T', ' ')}` : ''}. ادخل لقسم الشهادات للاستفادة من العرض!`,
        target_kind: 'all',
        created_by: user?.id ?? null,
      })
    }
    resetExamForm()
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
    if (!targetExam || draftQuestions.length === 0 || bulkImportingRef.current || saveQuestionsBulk.isPending) return

    const existingKeys = new Set(questions.map((q) => q.question_ar.trim().toLowerCase()))
    const items: ParsedMcqQuestion[] = []
    let skipped = 0
    for (const q of draftQuestions) {
      const key = q.question_ar.trim().toLowerCase()
      if (!key || existingKeys.has(key)) {
        skipped += 1
        continue
      }
      existingKeys.add(key)
      items.push(q)
    }

    if (items.length === 0) {
      setBulkRawText('')
      setDraftQuestions([])
      setBulkFeedback('كل هذه الأسئلة موجودة بالفعل في الامتحان — تم تجاهل التكرار.')
      return
    }

    const baseOrder = (questions[questions.length - 1]?.sort_order ?? questions.length) + 1
    if (shuffleOnImport) {
      for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[items[i], items[j]] = [items[j], items[i]]
      }
    }

    bulkImportingRef.current = true
    try {
      const count = await saveQuestionsBulk.mutateAsync(
        items.map((q, idx) => ({
          exam_id: targetExam,
          question_ar: q.question_ar.trim(),
          options: q.options.map((o) => o.trim()).filter(Boolean),
          correct_index: q.correct_index,
          sort_order: baseOrder + idx,
        })),
      )
      setBulkRawText('')
      setDraftQuestions([])
      setBulkFeedback(
        `تم اعتماد وإضافة ${count} سؤال MCQ إلى الامتحان بنجاح${shuffleOnImport ? ' (بترتيب عشوائي)' : ''}${skipped > 0 ? ` — تم تجاهل ${skipped} سؤال مكرر` : ''}.`,
      )
    } finally {
      bulkImportingRef.current = false
    }
  }

  function buildCustomAiPrompt() {
    const requestedCount = Math.min(1000, Math.max(1, Number(aiCount) || 25))
    return [
      `أنت خبير تربوي ومصمم اختبارات MCQ. اكتب لي ${requestedCount} سؤال اختيار من متعدد (MCQ) بدون تكرار.`,
      aiTopic.trim() ? `عنوان الدرس / الموضوع: ${aiTopic.trim()}` : '',
      aiKeywords.trim() ? `الكلمات المفتاحية: ${aiKeywords.trim()}` : '',
      aiGradeYear.trim() ? `السنة / المرحلة الدراسية: ${aiGradeYear.trim()}` : '',
      aiIntroInfo.trim() ? `معلومات افتتاحية: ${aiIntroInfo.trim()}` : '',
      `مستوى الصعوبة: ${aiDifficulty} | اللغة: ${aiLanguage}`,
      '',
      AI_MCQ_PROMPT,
    ]
      .filter(Boolean)
      .join('\n')
  }

  async function handleGenerateAiQuestions() {
    const topic = aiTopic.trim()
    if (!topic) {
      setAiError('يرجى كتابة عنوان الدرس أو الموضوع الأساسي أولاً.')
      return
    }
    const targetTotal = Math.min(1000, Math.max(1, Number(aiCount) || 25))
    setAiError('')
    setBulkFeedback('')
    setAiGenerating(true)
    aiCancelRef.current = false
    setAiProgress({ done: 0, total: targetTotal })

    const batchSize = 25
    let collected: ParsedMcqQuestion[] = []
    const seen = new Set<string>(questions.map((q) => q.question_ar.trim().toLowerCase()))

    try {
      const { data: sessionData } = await supabase.auth.getSession()
      const accessToken = sessionData?.session?.access_token ?? ''
      while (collected.length < targetTotal && !aiCancelRef.current) {
        const remaining = targetTotal - collected.length
        const askCount = Math.min(batchSize, remaining)
        const resp = await fetch('/api/generate-questions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
          },
          body: JSON.stringify({
            topic,
            keywords: aiKeywords.trim(),
            gradeYear: aiGradeYear.trim(),
            introInfo: aiIntroInfo.trim(),
            difficulty: aiDifficulty,
            language: aiLanguage,
            count: askCount,
            avoidQuestions: collected.slice(-30).map((q) => q.question_ar),
          }),
        })
        const data = await resp.json().catch(() => ({}))
        if (!resp.ok) {
          throw new Error(data?.error || 'تعذر توليد الأسئلة من السيرفر')
        }
        const batch: ParsedMcqQuestion[] = Array.isArray(data?.questions) ? data.questions : []
        let addedInBatch = 0
        for (const item of batch) {
          const norm = String(item.question_ar || '').trim().toLowerCase()
          if (!norm || seen.has(norm)) continue
          seen.add(norm)
          collected.push({
            question_ar: item.question_ar.trim(),
            options: item.options,
            correct_index: item.correct_index,
          })
          addedInBatch++
          if (collected.length >= targetTotal) break
        }
        setDraftQuestions([...collected])
        setAiProgress({ done: collected.length, total: targetTotal })
        if (addedInBatch === 0) break
      }
      if (collected.length > 0) {
        setBulkFeedback(`تم توليد ${collected.length} سؤال بنجاح! راجعها بالأسفل ثم اضغط "اعتماد وإضافة".`)
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'حدث خطأ أثناء توليد الأسئلة')
    } finally {
      setAiGenerating(false)
    }
  }

  function shuffleDraft() {
    setDraftQuestions((prev) => {
      const next = [...prev]
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[next[i], next[j]] = [next[j], next[i]]
      }
      return next
    })
  }

  function moveDraft(index: number, direction: -1 | 1) {
    const target = index + direction
    if (target < 0 || target >= draftQuestions.length) return
    setDraftQuestions((prev) => {
      const next = [...prev]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  function startEditSaved(q: (typeof questions)[number]) {
    setEditingSavedId(q.id)
    setEditQText(q.question_ar)
    setEditOpts([...(q.options ?? [])])
    setEditCorrectIdx(q.correct_index)
  }

  async function saveEditSaved() {
    if (!editingSavedId) return
    const cleanOpts = editOpts.map((o) => o.trim()).filter(Boolean)
    if (!editQText.trim() || cleanOpts.length < 2) return
    await updateQuestion.mutateAsync({
      id: editingSavedId,
      question_ar: editQText.trim(),
      options: cleanOpts,
      correct_index: Math.min(editCorrectIdx, cleanOpts.length - 1),
    })
    setEditingSavedId(null)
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
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-navy-900">إدارة الامتحانات والشهادات</h1>
        <p className="text-xs text-navy-600">اختر القسم المطلوب لفتحه والعمل عليه بشكل منظم.</p>
      </div>

      {/* Section Switcher Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setActiveSection((prev) => (prev === 'exam' ? null : 'exam'))}
          className={`flex items-start gap-3 rounded-2xl border p-4 text-right transition-all ${
            activeSection === 'exam'
              ? 'border-gold-400 bg-gold-50/70 shadow-sm ring-2 ring-gold-300'
              : 'border-navy-100 bg-white hover:border-navy-200 hover:bg-navy-50/40'
          }`}
        >
          <div className="rounded-xl bg-navy-900 p-2 text-gold-400">
            <FilePlus2 className="h-5 w-5" />
          </div>
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-navy-950">
              {editingExamId ? 'تعديل الاختبار الحالي' : 'إضافة اختبار وشهادة'}
            </p>
            <p className="text-[11px] text-navy-600">إنشاء اختبار جديد أو تعديل بياناته</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection((prev) => (prev === 'questions' ? null : 'questions'))}
          className={`flex items-start gap-3 rounded-2xl border p-4 text-right transition-all ${
            activeSection === 'questions'
              ? 'border-gold-400 bg-gold-50/70 shadow-sm ring-2 ring-gold-300'
              : 'border-navy-100 bg-white hover:border-navy-200 hover:bg-navy-50/40'
          }`}
        >
          <div className="rounded-xl bg-navy-900 p-2 text-gold-400">
            <BookOpen className="h-5 w-5" />
          </div>
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-navy-950">بنك الأسئلة (MCQ)</p>
            <p className="text-[11px] text-navy-600">{exams.length} امتحان • استيراد وتعديل وترتيب</p>
          </div>
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setActiveSection((prev) => (prev === 'designer' ? null : 'designer'))}
            className={`flex items-start gap-3 rounded-2xl border p-4 text-right transition-all ${
              activeSection === 'designer'
                ? 'border-gold-400 bg-gold-50/70 shadow-sm ring-2 ring-gold-300'
                : 'border-navy-100 bg-white hover:border-navy-200 hover:bg-navy-50/40'
            }`}
          >
            <div className="rounded-xl bg-navy-900 p-2 text-gold-400">
              <Palette className="h-5 w-5" />
            </div>
            <div className="space-y-0.5">
              <p className="text-sm font-bold text-navy-950">محرر قوالب الشهادات</p>
              <p className="text-[11px] text-navy-600">{templates.length} قالب محفوظ • رفع الإسطمبة</p>
            </div>
          </button>
        )}

        {isAdmin && (
          <button
            type="button"
            onClick={() => setActiveSection((prev) => (prev === 'certs' ? null : 'certs'))}
            className={`flex items-start gap-3 rounded-2xl border p-4 text-right transition-all ${
              activeSection === 'certs'
                ? 'border-gold-400 bg-gold-50/70 shadow-sm ring-2 ring-gold-300'
                : pendingCerts.length > 0
                  ? 'border-2 border-rose-400 bg-rose-50/50 shadow-sm hover:bg-rose-50'
                  : 'border-navy-100 bg-white hover:border-navy-200 hover:bg-navy-50/40'
            }`}
          >
            <div className={`rounded-xl p-2 ${pendingCerts.length > 0 ? 'bg-rose-600 text-white' : 'bg-navy-900 text-gold-400'}`}>
              <Award className="h-5 w-5" />
            </div>
            <div className="space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="text-sm font-bold text-navy-950">مراجعة وإصدار الشهادات</p>
                {pendingCerts.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-extrabold text-white">
                    <span className="h-1.5 w-1.5 rounded-full bg-white animate-ping" />
                    {pendingCerts.length} بانتظار قرارك
                  </span>
                )}
              </div>
              <p className="text-[11px] text-navy-600">{certs.length} شهادة • اعتماد وحذف</p>
            </div>
          </button>
        )}
      </div>

      {/* Create / Edit Exam */}
      {activeSection === 'exam' && (
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-navy-900">
            {editingExamId ? 'تعديل بيانات الاختبار / الشهادة' : 'إضافة اختبار أو شهادة دولية'}
          </h2>
          {editingExamId && (
            <Button type="button" size="sm" variant="outline" onClick={resetExamForm}>
              إلغاء التعديل
            </Button>
          )}
        </div>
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
              onChange={(e) => {
                const next = e.target.value
                setCourseId(next)
                if (next && !editingExamId && accessMode === 'open') {
                  setAccessMode('course_completed_only')
                }
              }}
              options={courses.map((c) => ({ value: c.id, label: c.title_ar }))}
            />
            <Select
              label="صلاحية دخول الامتحان والشهادة"
              value={accessMode}
              onChange={(e) => setAccessMode(e.target.value as ExamAccessMode)}
              options={[
                { value: 'course_completed_only', label: 'حصري لطلاب الدورة بعد إتمامها فقط' },
                { value: 'open', label: 'متاح للجميع (حتى لغير المسجلين)' },
                { value: 'code_or_proof', label: 'لطلاب الدورة + غير المسجلين بكود أو إثبات اجتياز' },
              ]}
            />
            {isAdmin && (
              <>
                <Input label="اسم الشهادة التي ستصدر" value={certTitle} onChange={(e) => setCertTitle(e.target.value)} />
                <Input label="رسوم الشهادة (ج.م — 0 للمجانية)" type="number" min="0" value={certFee} onChange={(e) => setCertFee(e.target.value)} dir="ltr" />
              </>
            )}
            <Input label="نقاط النجاح" type="number" min="0" value={pointsReward} onChange={(e) => setPointsReward(e.target.value)} dir="ltr" />
            <Input label="نسبة النجاح (%)" type="number" min="1" max="100" value={passingScore} onChange={(e) => setPassingScore(e.target.value)} dir="ltr" />
            <Input
              label="مدة الامتحان (بالدقائق — 0 بدون تايمر)"
              type="number"
              min="0"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              dir="ltr"
            />
            <Input
              label="عدد الساعات التدريبية للشهادة (اختياري)"
              hint="اتركه فارغاً لسحب ساعات الدورة المرتبطة تلقائياً"
              type="number"
              min="0"
              placeholder="مثال: 24"
              value={examTrainingHours}
              onChange={(e) => setExamTrainingHours(e.target.value)}
              dir="ltr"
            />
            <Input
              label="كود دخول الامتحان / كلمة السر (اختياري)"
              placeholder="مثال: UV-PASS3 — اتركه فارغاً إذا كان مفتوحاً"
              value={accessCode}
              onChange={(e) => setAccessCode(e.target.value)}
              dir="ltr"
            />
            {isAdmin && templates.length > 0 && (
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-navy-800">قالب تصميم الشهادة (اختياري)</label>
                <button
                  type="button"
                  onClick={() => setTemplatePickerTarget('examForm')}
                  className="flex h-10 w-full items-center justify-between rounded-xl border border-navy-200 bg-white px-3 text-sm text-navy-900 hover:border-gold-400"
                >
                  <span className="truncate">
                    {templates.find((t) => t.id === examTemplateId)?.name_ar ?? 'استخدام التصميم الافتراضي'}
                  </span>
                  <Palette className="h-4 w-4 shrink-0 text-gold-600" />
                </button>
              </div>
            )}
            {examKind === 'international_prep' && (
              <>
                <Input label="الجهة الدولية (مثل Google أو Amazon)" value={extProvider} onChange={(e) => setExtProvider(e.target.value)} />
                <Input label="رابط الامتحان المباشر" value={extUrl} onChange={(e) => setExtUrl(e.target.value)} dir="ltr" />
              </>
            )}
          </div>
          <Textarea label="الوصف" rows={2} value={descriptionAr} onChange={(e) => setDescriptionAr(e.target.value)} />
          {isAdmin && (
            <div className="space-y-3 rounded-xl border border-gold-200 bg-gold-50/40 p-3.5">
              <p className="text-xs font-bold text-navy-900">
                تخفيض وعرض محدود على رسوم الشهادة (اختياري)
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <Input
                  label="سعر العرض (0 = مجاني مؤقتاً)"
                  type="number"
                  min="0"
                  placeholder="اتركه فارغاً بدون عرض"
                  value={promoFee}
                  onChange={(e) => setPromoFee(e.target.value)}
                  dir="ltr"
                />
                <Input
                  label="نص/شارة العرض"
                  placeholder="مثال: عرض لفترة محدودة"
                  value={promoLabel}
                  onChange={(e) => setPromoLabel(e.target.value)}
                />
                <Input
                  label="بداية العرض"
                  type="datetime-local"
                  value={promoStartsAt}
                  onChange={(e) => setPromoStartsAt(e.target.value)}
                  dir="ltr"
                />
                <Input
                  label="نهاية العرض (التايمر)"
                  type="datetime-local"
                  value={promoEndsAt}
                  onChange={(e) => setPromoEndsAt(e.target.value)}
                  dir="ltr"
                />
              </div>
              {promoFee.trim() !== '' && (
                <Checkbox
                  label="إرسال إشعار لجميع الطلاب بهذا العرض والتخفيض"
                  checked={notifyStudents}
                  onChange={(e) => setNotifyStudents(e.target.checked)}
                />
              )}
            </div>
          )}
          <div className="space-y-2">
            <Checkbox
              label="إصدار الشهادة تلقائياً فور النجاح (عند إلغاء التحديد: تذهب لمراجعة واعتماد الأدمن أولاً حتى لو كانت مجانية)"
              checked={certAutoIssue}
              onChange={(e) => setCertAutoIssue(e.target.checked)}
            />
            <Checkbox label="منشور للطلاب" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={saveExam.isPending}>
              {editingExamId ? 'حفظ التعديلات' : 'حفظ الاختبار'}
            </Button>
            {editingExamId && (
              <Button type="button" variant="outline" onClick={resetExamForm}>
                إلغاء
              </Button>
            )}
          </div>
        </form>
      </Card>
      )}

      {/* Questions */}
      {activeSection === 'questions' && (
      exams.length > 0 ? (
        <Card className="space-y-6 border-navy-100 p-5 sm:p-6">
          {/* Top Exam Header & Quick Actions */}
          <div className="flex flex-col gap-4 rounded-2xl border border-navy-100 bg-gradient-to-l from-navy-50/80 via-white to-gold-50/40 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-gold-400 shadow-sm">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-navy-950">بنك الأسئلة الذكي (MCQ)</h2>
                  <p className="text-xs text-navy-600">
                    اختر الامتحان ثم ولّد الأسئلة بالذكاء الاصطناعي أو استوردها دفعة واحدة وراجعها قبل الاعتماد.
                  </p>
                </div>
              </div>
              {questions.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-xl bg-navy-900 px-3 py-1.5 text-xs font-bold text-gold-300">
                    {questions.length} سؤال محفوظ
                  </span>
                  <Button type="button" size="sm" variant="outline" onClick={() => handleExportQuestions('txt')}>
                    تصدير TXT
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => handleExportQuestions('json')}>
                    تصدير JSON
                  </Button>
                </div>
              )}
            </div>

            <div className="grid gap-3 lg:grid-cols-[1.2fr_auto] lg:items-end">
              <Select
                label="الامتحان المختار"
                value={selectedExamId || exams[0]?.id || ''}
                onChange={(e) => {
                  setSelectedExamId(e.target.value)
                  setBulkFeedback('')
                }}
                options={exams.map((ex) => ({
                  value: ex.id,
                  label: `${ex.title_ar}${ex.duration_minutes > 0 ? ` (${ex.duration_minutes} د)` : ''}`,
                }))}
              />
              {currentExam && (
                <div className="flex flex-wrap items-end gap-2">
                  <Input
                    label="التايمر (دقائق)"
                    type="number"
                    min="0"
                    className="w-28"
                    value={editDurationMinutes}
                    onChange={(e) => setEditDurationMinutes(e.target.value)}
                    dir="ltr"
                  />
                  <Input
                    label="الساعات (للشهادة)"
                    type="number"
                    min="0"
                    className="w-28"
                    placeholder="من الدورة"
                    value={editExamTrainingHours}
                    onChange={(e) => setEditExamTrainingHours(e.target.value)}
                    dir="ltr"
                  />
                  <Input
                    label="كود الدخول (كلمة السر)"
                    className="w-36"
                    placeholder="مفتوح"
                    value={editAccessCode}
                    onChange={(e) => setEditAccessCode(e.target.value)}
                    dir="ltr"
                  />
                  <Select
                    label="صلاحية الدخول"
                    className="w-48"
                    value={editAccessMode}
                    onChange={(e) => setEditAccessMode(e.target.value as ExamAccessMode)}
                    options={[
                      { value: 'course_completed_only', label: 'بعد إتمام الدورة فقط' },
                      { value: 'open', label: 'متاح للجميع' },
                      { value: 'code_or_proof', label: 'كود أو إثبات لغير المسجلين' },
                    ]}
                  />
                  {isAdmin && templates.length > 0 && (
                    <div className="space-y-1">
                      <label className="block text-xs font-semibold text-navy-800">قالب الشهادة</label>
                      <button
                        type="button"
                        onClick={() => setTemplatePickerTarget('currentExam')}
                        className="flex h-10 min-w-[155px] items-center justify-between gap-2 rounded-xl border border-navy-200 bg-white px-3 text-xs font-semibold text-navy-900 hover:border-gold-400"
                      >
                        <span className="truncate">
                          {templates.find((t) => t.id === editExamTemplateId)?.name_ar ?? 'الافتراضي'}
                        </span>
                        <Palette className="h-3.5 w-3.5 shrink-0 text-gold-600" />
                      </button>
                    </div>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    loading={saveExam.isPending}
                    onClick={async () => {
                      await saveExam.mutateAsync({
                        id: currentExam.id,
                        title_ar: currentExam.title_ar,
                        duration_minutes: Math.max(0, Number(editDurationMinutes) || 0),
                        training_hours:
                          editExamTrainingHours.trim() !== ''
                            ? Math.max(0, Math.round(Number(editExamTrainingHours) || 0)) || null
                            : null,
                        access_code: editAccessCode.trim(),
                        access_mode: editAccessMode,
                        template_id: editExamTemplateId || null,
                      })
                      setDurationSavedMsg('تم الحفظ ✓')
                      setTimeout(() => setDurationSavedMsg(''), 2500)
                    }}
                  >
                    حفظ الإعدادات
                  </Button>
                  {isAdmin && (
                    <>
                      <Button type="button" size="sm" variant="outline" onClick={() => startEditExam(currentExam)}>
                        <Pencil className="h-3.5 w-3.5" />
                        تعديل الامتحان
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        loading={saveExam.isPending}
                        onClick={() =>
                          saveExam.mutate({
                            id: currentExam.id,
                            title_ar: currentExam.title_ar,
                            is_published: !currentExam.is_published,
                          })
                        }
                      >
                        {currentExam.is_published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        {currentExam.is_published ? 'إخفاء' : 'نشر'}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="danger"
                        loading={deleteExam.isPending}
                        onClick={async () => {
                          if (!window.confirm(`هل أنت متأكد من حذف امتحان "${currentExam.title_ar}" نهائياً؟`)) return
                          await deleteExam.mutateAsync(currentExam.id)
                          setSelectedExamId('')
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        حذف
                      </Button>
                    </>
                  )}
                  {durationSavedMsg && <span className="text-xs font-semibold text-emerald-700">{durationSavedMsg}</span>}
                </div>
              )}
            </div>
          </div>

          {/* 3 Clean Mode Tabs */}
          <div className="grid gap-2.5 sm:grid-cols-3">
            {[
              {
                key: 'ai' as const,
                title: 'توليد بالذكاء الاصطناعي',
                desc: 'اكتب عنوان الدرس والكلمات المفتاحية والعدد (حتى 1000 سؤال)',
                icon: Sparkles,
              },
              {
                key: 'bulk' as const,
                title: 'استيراد جماعي (نسخ / ملف)',
                desc: 'الصق أسئلة جاهزة أو ارفع ملف TXT / JSON',
                icon: FilePlus2,
              },
              {
                key: 'single' as const,
                title: 'إضافة سؤال واحد يدوياً',
                desc: 'أضف سؤالاً واحداً باختياراته بسرعة',
                icon: Plus,
              },
            ].map((m) => {
              const Icon = m.icon
              const active = questionMode === m.key
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setQuestionMode(m.key)}
                  className={`flex items-start gap-3 rounded-2xl border p-3.5 text-right transition-all ${
                    active
                      ? 'border-gold-400 bg-navy-900 text-white shadow-md ring-2 ring-gold-300/40'
                      : 'border-navy-100 bg-white text-navy-800 hover:border-navy-300 hover:bg-navy-50/60'
                  }`}
                >
                  <div
                    className={`mt-0.5 rounded-xl p-2 ${
                      active ? 'bg-gold-400 text-navy-950' : 'bg-navy-50 text-navy-700'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold">{m.title}</p>
                    <p className={`mt-0.5 text-[11px] leading-snug ${active ? 'text-navy-200' : 'text-navy-500'}`}>
                      {m.desc}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>

          {questionMode === 'ai' && (
            <div className="space-y-4 rounded-2xl border border-gold-300/70 bg-gradient-to-br from-navy-50/70 via-white to-gold-50/40 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-gold-600" />
                  <div>
                    <h3 className="text-sm font-bold text-navy-950">المولّد الذكي للأسئلة</h3>
                    <p className="text-xs text-navy-600">
                      حدّد تفاصيل الدرس وعدد الأسئلة المطلوب (يتم التوليد تلقائياً على دفعات ذكية لتفادي التكرار).
                    </p>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await navigator.clipboard.writeText(buildCustomAiPrompt())
                    setAiCustomPromptCopied(true)
                    setTimeout(() => setAiCustomPromptCopied(false), 2500)
                  }}
                >
                  {aiCustomPromptCopied ? 'تم نسخ البرومبت المخصص ✓' : 'نسخ برومبت مخصص بهذه البيانات'}
                </Button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="عنوان الدرس / الموضوع الأساسي *"
                  placeholder="مثال: أساسيات البرمجة بلغة Python — الحلقات التكرارية"
                  value={aiTopic}
                  onChange={(e) => setAiTopic(e.target.value)}
                />
                <Input
                  label="الكلمات المفتاحية (اختياري)"
                  placeholder="مثال: for loop, while, range, break, continue"
                  value={aiKeywords}
                  onChange={(e) => setAiKeywords(e.target.value)}
                />
                <Input
                  label="السنة / المرحلة الدراسية (اختياري)"
                  placeholder="مثال: الصف الأول الثانوي (بكالوريا) 2026"
                  value={aiGradeYear}
                  onChange={(e) => setAiGradeYear(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Select
                    label="مستوى الصعوبة"
                    value={aiDifficulty}
                    onChange={(e) => setAiDifficulty(e.target.value)}
                    options={[
                      { value: 'متنوع', label: 'متنوع (سهل/متوسط/صعب)' },
                      { value: 'سهل', label: 'سهل (مفاهيم أساسية)' },
                      { value: 'متوسط', label: 'متوسط' },
                      { value: 'متقدم', label: 'متقدم (قدرات عليا)' },
                    ]}
                  />
                  <Select
                    label="لغة الأسئلة"
                    value={aiLanguage}
                    onChange={(e) => setAiLanguage(e.target.value)}
                    options={[
                      { value: 'العربية', label: 'العربية' },
                      { value: 'العربية مع مصطلحات إنجليزية', label: 'عربي + مصطلحات EN' },
                      { value: 'الإنجليزية', label: 'الإنجليزية (English)' },
                    ]}
                  />
                </div>
              </div>

              <Textarea
                label="معلومات افتتاحية عامة / نقاط التركيز في الدرس (اختياري)"
                rows={2}
                placeholder="اكتب أي ملخص أو قواعد أو نقاط محددة تحب أن يركز عليها الذكاء الاصطناعي أثناء صياغة الأسئلة..."
                value={aiIntroInfo}
                onChange={(e) => setAiIntroInfo(e.target.value)}
              />

              <div className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-navy-100 bg-white p-3.5">
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-navy-900">عدد الأسئلة المطلوب (من 1 إلى 1000 سؤال)</label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {['10', '25', '50', '100', '200', '500', '1000'].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setAiCount(preset)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
                          aiCount === preset
                            ? 'border-navy-900 bg-navy-900 text-gold-300'
                            : 'border-navy-200 bg-navy-50/60 text-navy-700 hover:bg-navy-100'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                    <input
                      type="number"
                      min="1"
                      max="1000"
                      value={aiCount}
                      onChange={(e) => setAiCount(e.target.value)}
                      dir="ltr"
                      className="h-8 w-20 rounded-lg border border-navy-200 bg-white px-2 text-center text-xs font-bold text-navy-900"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {aiGenerating && (
                    <Button
                      type="button"
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        aiCancelRef.current = true
                      }}
                    >
                      إيقاف التوليد
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="md"
                    variant="gold"
                    loading={aiGenerating}
                    onClick={handleGenerateAiQuestions}
                  >
                    <Sparkles className="h-4 w-4" />
                    {aiGenerating ? 'جاري التوليد...' : `توليد ${Math.min(1000, Math.max(1, Number(aiCount) || 25))} سؤال الآن`}
                  </Button>
                </div>
              </div>

              {aiProgress && aiGenerating && (
                <div className="space-y-1.5 rounded-xl border border-gold-200 bg-gold-50/70 p-3">
                  <div className="flex items-center justify-between text-xs font-bold text-navy-900">
                    <span>جاري توليد الأسئلة على دفعات ذكية...</span>
                    <span>
                      {aiProgress.done} / {aiProgress.total} سؤال
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-navy-100">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-navy-800 to-gold-500 transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.round((aiProgress.done / aiProgress.total) * 100))}%` }}
                    />
                  </div>
                </div>
              )}

              {aiError && (
                <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  <p className="font-bold">{aiError}</p>
                  <p className="text-[11px] text-rose-700">
                    تقدر مؤقتاً تضغط على زر <strong>"نسخ برومبت مخصص بهذه البيانات"</strong> بالأعلى، وتلصق النتيجة في تبويب <strong>استيراد جماعي</strong>.
                  </p>
                </div>
              )}

              {bulkFeedback && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                  {bulkFeedback}
                </div>
              )}
            </div>
          )}

          {questionMode === 'bulk' && (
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

              <div className="rounded-xl border border-navy-200 bg-white p-3 text-xs text-navy-800 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-navy-900">
                    💡 لو حابب تجيب أسئلة من ChatGPT أو Gemini وتلصقها هنا بدون أي أخطاء، انسخ هذا البرومبت واديه لموقع الذكاء الاصطناعي:
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="gold"
                      onClick={async () => {
                        await navigator.clipboard.writeText(AI_MCQ_PROMPT)
                        setPromptCopied(true)
                        setTimeout(() => setPromptCopied(false), 2500)
                      }}
                    >
                      {promptCopied ? 'تم نسخ البرومبت ✓' : 'نسخ برومبت الذكاء الاصطناعي'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setShowAiPrompt((v) => !v)}
                    >
                      {showAiPrompt ? 'إخفاء البرومبت' : 'عرض البرومبت'}
                    </Button>
                  </div>
                </div>
                {showAiPrompt && (
                  <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg border border-navy-100 bg-navy-50/70 p-3 text-[11px] leading-relaxed text-navy-800">
                    {AI_MCQ_PROMPT}
                  </pre>
                )}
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
            </div>
          )}

          {questionMode !== 'single' && draftQuestions.length > 0 && (
            <div className="space-y-3 rounded-2xl border border-navy-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-navy-900">
                  معاينة الأسئلة الجاهزة للاعتماد ({draftQuestions.length} سؤال) — اضغط على أي اختيار لتحديده كإجابة صحيحة أو عدّل ورتّب:
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <Checkbox
                    label="ترتيب عشوائي عند الإضافة"
                    checked={shuffleOnImport}
                    onChange={(e) => setShuffleOnImport(e.target.checked)}
                  />
                  <Button type="button" size="sm" variant="outline" onClick={shuffleDraft}>
                    <Shuffle className="h-3.5 w-3.5" />
                    خلط الآن
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setDraftQuestions([])
                      setBulkRawText('')
                    }}
                  >
                    مسح الكل
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="gold"
                    loading={saveQuestionsBulk.isPending}
                    disabled={saveQuestionsBulk.isPending}
                    onClick={handleBulkImport}
                  >
                    اعتماد وإضافة {draftQuestions.length} سؤال للامتحان
                  </Button>
                </div>
              </div>
              <div className="max-h-96 space-y-2 overflow-y-auto pr-1 text-xs">
                {draftQuestions.map((pq, i) => (
                  <div key={i} className="space-y-2 rounded-lg border border-navy-100 bg-navy-50/40 p-2.5">
                    <div className="flex items-start justify-between gap-2">
                      {editingDraftIdx === i ? (
                        <input
                          className="w-full rounded-lg border border-navy-200 bg-white px-2.5 py-1 text-xs font-bold text-navy-900"
                          value={pq.question_ar}
                          onChange={(e) =>
                            setDraftQuestions((prev) =>
                              prev.map((item, idx) => (idx === i ? { ...item, question_ar: e.target.value } : item)),
                            )
                          }
                        />
                      ) : (
                        <p className="font-bold text-navy-900">
                          {i + 1}. {pq.question_ar}
                        </p>
                      )}
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveDraft(i, -1)}
                          disabled={i === 0}
                          className="rounded border border-navy-200 bg-white px-1.5 py-0.5 text-[11px] hover:bg-navy-50 disabled:opacity-40"
                          title="تحريك لأعلى"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          onClick={() => moveDraft(i, 1)}
                          disabled={i === draftQuestions.length - 1}
                          className="rounded border border-navy-200 bg-white px-1.5 py-0.5 text-[11px] hover:bg-navy-50 disabled:opacity-40"
                          title="تحريك لأسفل"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingDraftIdx(editingDraftIdx === i ? null : i)}
                          className="rounded border border-navy-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-navy-700 hover:bg-navy-50"
                        >
                          {editingDraftIdx === i ? 'تم' : 'تعديل'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftQuestions((prev) => prev.filter((_, idx) => idx !== i))
                          }
                          className="rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                        >
                          حذف
                        </button>
                      </div>
                    </div>

                    {editingDraftIdx === i ? (
                      <div className="grid gap-1.5 sm:grid-cols-2">
                        {pq.options.map((opt, oIdx) => (
                          <div key={oIdx} className="flex items-center gap-1">
                            <input
                              type="radio"
                              name={`draft-correct-${i}`}
                              checked={oIdx === pq.correct_index}
                              onChange={() =>
                                setDraftQuestions((prev) =>
                                  prev.map((item, idx) => (idx === i ? { ...item, correct_index: oIdx } : item)),
                                )
                              }
                            />
                            <input
                              className="w-full rounded border border-navy-200 bg-white px-2 py-1 text-xs"
                              value={opt}
                              onChange={(e) =>
                                setDraftQuestions((prev) =>
                                  prev.map((item, idx) =>
                                    idx === i
                                      ? {
                                          ...item,
                                          options: item.options.map((o, oi) => (oi === oIdx ? e.target.value : o)),
                                        }
                                      : item,
                                  ),
                                )
                              }
                            />
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {pq.options.map((opt, oIdx) => (
                          <button
                            key={oIdx}
                            type="button"
                            onClick={() =>
                              setDraftQuestions((prev) =>
                                prev.map((item, idx) => (idx === i ? { ...item, correct_index: oIdx } : item)),
                              )
                            }
                            title="اضغط لتحديد هذا الاختيار كإجابة صحيحة"
                            className={
                              oIdx === pq.correct_index
                                ? 'rounded-md bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800 ring-1 ring-emerald-300'
                                : 'rounded-md bg-white px-2 py-0.5 text-navy-700 hover:bg-navy-100'
                            }
                          >
                            {opt} {oIdx === pq.correct_index ? '✓' : ''}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {questionMode === 'single' && (
            <form onSubmit={handleAddQuestion} className="space-y-3 rounded-2xl border border-navy-100 bg-navy-50/50 p-4">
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

          <div className="space-y-2 rounded-xl border border-navy-100 bg-navy-50/40 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowSavedQuestions((v) => !v)}
                className="flex items-center gap-2 text-sm font-bold text-navy-900 hover:text-navy-700"
              >
                {showSavedQuestions ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                <span>
                  {showSavedQuestions ? 'إخفاء' : 'عرض'} أسئلة الامتحان المحفوظة ({questions.length} سؤال)
                </span>
              </button>
              <div className="flex flex-wrap items-center gap-2">
                {duplicateQuestionIds.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    loading={deleteQuestionsBulk.isPending}
                    onClick={() => deleteQuestionsBulk.mutate(duplicateQuestionIds)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    حذف المكرر ({duplicateQuestionIds.length})
                  </Button>
                )}
                {questions.length > 1 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    loading={shuffleSaved.isPending}
                    onClick={() => shuffleSaved.mutate(questions)}
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    ترتيب عشوائي للأسئلة
                  </Button>
                )}
              </div>
            </div>

            {showSavedQuestions && (
              <div className="max-h-[420px] space-y-2 overflow-y-auto pt-2 pr-1">
                {questions.length === 0 ? (
                  <p className="text-xs text-navy-500">لا توجد أسئلة مضافة لهذا الاختبار بعد.</p>
                ) : (
                  questions.map((q, idx) => (
              <div key={q.id} className="rounded-xl border border-navy-100 p-3 text-sm">
                {editingSavedId === q.id ? (
                  <div className="space-y-2">
                    <Input label={`تعديل سؤال ${idx + 1}`} value={editQText} onChange={(e) => setEditQText(e.target.value)} />
                    <div className="grid gap-2 sm:grid-cols-2">
                      {editOpts.map((opt, oIdx) => (
                        <div key={oIdx} className="flex items-center gap-1.5">
                          <input
                            type="radio"
                            name={`saved-correct-${q.id}`}
                            checked={editCorrectIdx === oIdx}
                            onChange={() => setEditCorrectIdx(oIdx)}
                          />
                          <input
                            className="w-full rounded-lg border border-navy-200 px-2.5 py-1.5 text-xs"
                            value={opt}
                            onChange={(e) =>
                              setEditOpts((prev) => prev.map((v, vi) => (vi === oIdx ? e.target.value : v)))
                            }
                          />
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="gold" loading={updateQuestion.isPending} onClick={saveEditSaved}>
                        حفظ التعديل
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setEditingSavedId(null)}>
                        إلغاء
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <p>
                        <strong>{idx + 1}.</strong> {q.question_ar}
                      </p>
                      <div className="flex flex-wrap gap-1.5 text-xs">
                        {(q.options ?? []).map((opt, oIdx) => (
                          <span
                            key={oIdx}
                            className={
                              oIdx === q.correct_index
                                ? 'rounded-md bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800'
                                : 'rounded-md bg-navy-50 px-2 py-0.5 text-navy-700'
                            }
                          >
                            {opt} {oIdx === q.correct_index ? '✓' : ''}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={idx === 0 || swapQuestionOrder.isPending}
                        onClick={() =>
                          swapQuestionOrder.mutate({
                            first: { id: q.id, sort_order: q.sort_order },
                            second: { id: questions[idx - 1].id, sort_order: questions[idx - 1].sort_order },
                          })
                        }
                      >
                        ↑
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={idx === questions.length - 1 || swapQuestionOrder.isPending}
                        onClick={() =>
                          swapQuestionOrder.mutate({
                            first: { id: q.id, sort_order: q.sort_order },
                            second: { id: questions[idx + 1].id, sort_order: questions[idx + 1].sort_order },
                          })
                        }
                      >
                        ↓
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => startEditSaved(q)}>
                        تعديل
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => deleteQuestion.mutate(q.id)}>
                        حذف
                      </Button>
                    </div>
                  </div>
                )}
              </div>
                  ))
                )}
              </div>
            )}
          </div>
        </Card>
      ) : (
        <Card className="p-6 text-center text-sm text-navy-600">
          لا توجد امتحانات بعد. أضف أول اختبار من تبويب <strong>إضافة اختبار وشهادة</strong>.
        </Card>
      )
      )}

      {/* Certificate Designer */}
      {isAdmin && activeSection === 'designer' && (
        <section className="space-y-6">
          <Card className="space-y-5 border-gold-200">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Palette className="h-5 w-5 text-gold-600" />
                <div>
                  <h2 className="text-lg font-bold text-navy-900">محرر تصميم وقوالب الشهادات</h2>
                  <p className="text-xs text-navy-600">
                    ارفع إسطمبة/خلفية الشهادة أو اختر الألوان، وحدد أماكن وأحجام العناصر المتغيرة لكل طالب (الاسم، التاريخ، الـ ID، والـ QR)، واحفظ أكثر من نسخة لربط كل امتحان بتصميمه الخاص.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {editingTemplateId && (
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    loading={deleteTemplate.isPending}
                    onClick={async () => {
                      await deleteTemplate.mutateAsync(editingTemplateId)
                      loadTemplateIntoEditor('')
                    }}
                  >
                    حذف القالب
                  </Button>
                )}
                <Button
                  type="button"
                  size="sm"
                  variant="gold"
                  loading={saveTemplate.isPending}
                  onClick={async () => {
                    if (!tplName.trim()) return
                    await saveTemplate.mutateAsync({
                      id: editingTemplateId || undefined,
                      nameAr: tplName,
                      bgImageFile: tplBgFile,
                      existingBgImagePath: tplExistingBgPath,
                      bgColor,
                      accentColor,
                      layout: tplLayout,
                      isDefault: tplIsDefault,
                    })
                    localStorage.setItem('ept_cert_bg', bgColor)
                    localStorage.setItem('ept_cert_accent', accentColor)
                    setTplBgFile(null)
                    setDesignSavedMsg('تم حفظ قالب الشهادة في قاعدة البيانات بنجاح ✓')
                    setTimeout(() => setDesignSavedMsg(''), 3500)
                  }}
                >
                  {editingTemplateId ? 'تحديث القالب المحفوظ' : 'حفظ كقالب شهادة جديد'}
                </Button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-navy-800">القوالب المحفوظة ({templates.length})</label>
                <button
                  type="button"
                  onClick={() => setTemplatePickerTarget('editor')}
                  className="flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-navy-200 bg-white px-3 text-sm font-semibold text-navy-900 hover:border-gold-400"
                >
                  <span className="truncate">
                    {editingTemplateId
                      ? templates.find((t) => t.id === editingTemplateId)?.name_ar ?? 'قالب محدد'
                      : '+ إنشاء قالب شهادة جديد'}
                  </span>
                  <Palette className="h-4 w-4 shrink-0 text-gold-600" />
                </button>
              </div>
              <Input
                label="اسم التصميم / النسخة"
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                placeholder="مثال: شهادة البرمجة الرسمية"
              />
              <FileInput
                label="رفع إسطمبة / خلفية الشهادة (صورة)"
                accept="image/*"
                file={tplBgFile}
                onChange={setTplBgFile}
              />
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs">
              <label className="flex items-center gap-2 rounded-lg border border-navy-100 bg-navy-50/50 px-3 py-2 font-semibold">
                لون الخلفية
                <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} />
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-navy-100 bg-navy-50/50 px-3 py-2 font-semibold">
                اللون الذهبي / الإطار
                <input type="color" value={accentColor} onChange={(e) => setAccentColor(e.target.value)} />
              </label>
              <Checkbox
                label="تعيين كتصميم افتراضي"
                checked={tplIsDefault}
                onChange={(e) => setTplIsDefault(e.target.checked)}
              />
              {tplExistingBgPath && (
                <button
                  type="button"
                  onClick={() => setTplExistingBgPath(null)}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 font-semibold text-rose-700 hover:bg-rose-100"
                >
                  إزالة الخلفية المرفوعة
                </button>
              )}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-navy-500">ألوان سريعة:</span>
                {[
                  { label: 'كحلي ملكي', bg: '#0B2C71', accent: '#F6BC33' },
                  { label: 'زمردي فاخر', bg: '#064E3B', accent: '#FBBF24' },
                  { label: 'أسود ذهبي', bg: '#111827', accent: '#F59E0B' },
                  { label: 'عنابي كلاسيك', bg: '#581C2F', accent: '#FCD34D' },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setBgColor(preset.bg)
                      setAccentColor(preset.accent)
                    }}
                    className="rounded-lg border border-navy-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-navy-800 hover:bg-navy-50"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-navy-100 bg-navy-50/50 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-navy-900">
                    التحكم الكامل في خانات الشهادة (إظهار/إخفاء + قفل/فتح التعديل)
                  </p>
                  <p className="text-[11px] text-navy-600">
                    لكل خانة مفتاحان مستقلان: مفتاح لإظهارها أو إخفائها في الشهادة، ومفتاح لفتح أو إغلاق تعديل المسافات والحجم واللون لمنع أي تغيير غير مقصود.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setUnlockedFields({
                        holderName: true,
                        titleAr: true,
                        trainingHours: true,
                        issuedAt: true,
                        certCode: true,
                        qr: true,
                        freeBadge: true,
                      })
                    }
                    className="rounded-lg border border-navy-200 bg-white px-2.5 py-1 text-[11px] font-bold text-navy-800 hover:bg-navy-50"
                  >
                    فتح تعديل الكل
                  </button>
                  <button
                    type="button"
                    onClick={() => setUnlockedFields({})}
                    className="rounded-lg border border-navy-200 bg-white px-2.5 py-1 text-[11px] font-bold text-navy-800 hover:bg-navy-50"
                  >
                    قفل الكل
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(
                  [
                    { key: 'holderName', label: 'اسم الطالب', hasColor: true, minSize: 10, maxSize: 48 },
                    { key: 'titleAr', label: 'اسم / عنوان الشهادة', hasColor: true, minSize: 10, maxSize: 44 },
                    { key: 'trainingHours', label: 'عدد الساعات التدريبية', hasColor: true, minSize: 10, maxSize: 32 },
                    { key: 'issuedAt', label: 'تاريخ الإصدار', hasColor: true, minSize: 10, maxSize: 32 },
                    { key: 'certCode', label: 'كود / ID الشهادة', hasColor: true, minSize: 10, maxSize: 32 },
                    { key: 'qr', label: 'رمز QR للتحقق', hasColor: false, minSize: 48, maxSize: 140 },
                    { key: 'freeBadge', label: 'شارة FREE / مجاني', hasColor: true, minSize: 10, maxSize: 32 },
                  ] as const
                ).map((field) => {
                  const cfg = tplLayout[field.key]
                  const isUnlocked = Boolean(unlockedFields[field.key])
                  const isHours = field.key === 'trainingHours'
                  const isBadge = field.key === 'freeBadge'

                  return (
                    <div
                      key={field.key}
                      className={`space-y-2.5 rounded-xl border p-3 transition ${
                        !cfg.visible
                          ? 'border-navy-100 bg-white/60 opacity-75'
                          : isUnlocked
                            ? 'border-gold-400 bg-white shadow-sm ring-1 ring-gold-300/60'
                            : 'border-navy-100 bg-white'
                      }`}
                    >
                      {/* Row 1: Visibility Toggle */}
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex cursor-pointer items-center gap-2 font-bold text-navy-900">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-navy-800"
                            checked={cfg.visible}
                            onChange={(e) =>
                              setTplLayout((prev) => ({
                                ...prev,
                                [field.key]: { ...prev[field.key], visible: e.target.checked },
                              }))
                            }
                          />
                          <span>{field.label}</span>
                        </label>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            cfg.visible ? 'bg-emerald-100 text-emerald-800' : 'bg-navy-100 text-navy-600'
                          }`}
                        >
                          {cfg.visible ? 'مفعّلة' : 'مخفية'}
                        </span>
                      </div>

                      {/* Row 2: Edit Position & Size Lock Toggle */}
                      <div className="flex items-center justify-between gap-2 border-t border-navy-100/80 pt-2">
                        <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-navy-700">
                          <input
                            type="checkbox"
                            className="h-3.5 w-3.5 accent-gold-500"
                            checked={isUnlocked}
                            onChange={(e) =>
                              setUnlockedFields((prev) => ({ ...prev, [field.key]: e.target.checked }))
                            }
                          />
                          {isUnlocked ? (
                            <Unlock className="h-3.5 w-3.5 text-gold-600" />
                          ) : (
                            <Lock className="h-3.5 w-3.5 text-navy-400" />
                          )}
                          <span>تعديل الموضع والحجم</span>
                        </label>

                        {isUnlocked ? (
                          <button
                            type="button"
                            title="إعادة الضبط للوضع الافتراضي"
                            onClick={() =>
                              setTplLayout((prev) => ({
                                ...prev,
                                [field.key]: { ...DEFAULT_CERT_LAYOUT[field.key], visible: cfg.visible },
                              }))
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-navy-200 px-1.5 py-0.5 text-[10px] font-bold text-navy-600 hover:bg-navy-50"
                          >
                            <RotateCcw className="h-3 w-3" />
                            افتراضي
                          </button>
                        ) : (
                          <span className="font-mono text-[10px] text-navy-500" dir="ltr">
                            X:{cfg.x}% · Y:{cfg.y}% · {cfg.size}px
                          </span>
                        )}
                      </div>

                      {/* Optional Text Controls for Training Hours */}
                      {isHours && cfg.visible && (
                        <div className="space-y-1.5 border-t border-navy-100/80 pt-2">
                          <span className="block text-[10px] font-bold text-navy-600">
                            صيغة عرض الساعات (استخدم {'{hours}'} لمكان الرقم):
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {[
                              'تم استكمال {hours} ساعة تدريبية',
                              'بواقع {hours} ساعة تدريبية',
                              '{hours} ساعة تدريبية',
                              '{hours} Training Hours',
                            ].map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() =>
                                  setTplLayout((prev) => ({
                                    ...prev,
                                    trainingHours: { ...prev.trainingHours, templateText: preset },
                                  }))
                                }
                                className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition ${
                                  tplLayout.trainingHours.templateText === preset
                                    ? 'border-navy-900 bg-navy-900 text-gold-300'
                                    : 'border-navy-200 bg-white text-navy-700 hover:bg-navy-50'
                                }`}
                              >
                                {preset}
                              </button>
                            ))}
                          </div>
                          <input
                            type="text"
                            value={tplLayout.trainingHours.templateText}
                            onChange={(e) =>
                              setTplLayout((prev) => ({
                                ...prev,
                                trainingHours: { ...prev.trainingHours, templateText: e.target.value },
                              }))
                            }
                            placeholder="تم استكمال {hours} ساعة تدريبية"
                            className="h-7 w-full rounded-md border border-navy-200 bg-white px-2 text-[11px] font-semibold text-navy-900"
                          />
                        </div>
                      )}

                      {/* Optional Text Controls for Free Badge */}
                      {isBadge && cfg.visible && (
                        <div className="space-y-1.5 border-t border-navy-100/80 pt-2">
                          <div className="flex flex-wrap gap-1">
                            {['FREE', 'مجاني', 'شهادة مجانية'].map((label) => (
                              <button
                                key={label}
                                type="button"
                                onClick={() =>
                                  setTplLayout((prev) => ({
                                    ...prev,
                                    freeBadge: { ...prev.freeBadge, text: label },
                                  }))
                                }
                                className={`rounded-md border px-2 py-0.5 text-[10px] font-bold transition ${
                                  tplLayout.freeBadge.text === label
                                    ? 'border-navy-900 bg-navy-900 text-white'
                                    : 'border-navy-200 bg-white text-navy-800 hover:bg-navy-50'
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                          <input
                            type="text"
                            value={tplLayout.freeBadge.text}
                            onChange={(e) =>
                              setTplLayout((prev) => ({
                                ...prev,
                                freeBadge: { ...prev.freeBadge, text: e.target.value },
                              }))
                            }
                            placeholder="FREE أو مجاني"
                            className="h-7 w-full rounded-md border border-navy-200 bg-white px-2 text-[11px] font-bold text-navy-900"
                          />
                        </div>
                      )}

                      {/* Unlocked Position / Size / Color Controls */}
                      {isUnlocked && (
                        <div className="space-y-2 border-t border-gold-200 pt-2">
                          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                            <label>
                              أفقي ({cfg.x}%)
                              <input
                                type="range"
                                min="5"
                                max="95"
                                value={cfg.x}
                                onChange={(e) =>
                                  setTplLayout((prev) => ({
                                    ...prev,
                                    [field.key]: { ...prev[field.key], x: Number(e.target.value) },
                                  }))
                                }
                                className="w-full"
                              />
                            </label>
                            <label>
                              رأسي ({cfg.y}%)
                              <input
                                type="range"
                                min="5"
                                max="95"
                                value={cfg.y}
                                onChange={(e) =>
                                  setTplLayout((prev) => ({
                                    ...prev,
                                    [field.key]: { ...prev[field.key], y: Number(e.target.value) },
                                  }))
                                }
                                className="w-full"
                              />
                            </label>
                            <label>
                              الحجم ({cfg.size}px)
                              <input
                                type="range"
                                min={field.minSize}
                                max={field.maxSize}
                                value={cfg.size}
                                onChange={(e) =>
                                  setTplLayout((prev) => ({
                                    ...prev,
                                    [field.key]: { ...prev[field.key], size: Number(e.target.value) },
                                  }))
                                }
                                className="w-full"
                              />
                            </label>
                          </div>
                          {field.hasColor && 'color' in cfg && (
                            <label className="flex items-center justify-between rounded-lg bg-navy-50/70 px-2.5 py-1.5 text-[11px] font-semibold text-navy-800">
                              <span>لون النص</span>
                              <input
                                type="color"
                                value={cfg.color}
                                onChange={(e) =>
                                  setTplLayout((prev) => ({
                                    ...prev,
                                    [field.key]: { ...prev[field.key], color: e.target.value },
                                  }))
                                }
                              />
                            </label>
                          )}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            {designSavedMsg && (
              <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">{designSavedMsg}</p>
            )}

            <CertificateCard
              showActions={false}
              overrideBgUrl={previewBgDataUrl}
              overrideTemplate={{
                bg_image_path: tplExistingBgPath,
                bg_color: bgColor,
                accent_color: accentColor,
                layout: tplLayout as unknown as Record<string, unknown>,
              }}
              cert={{
                id: 'preview',
                cert_code: 'EPT-2026-PREVIEW',
                student_id: 'preview',
                exam_id: null,
                room_id: null,
                title_ar: 'شهادة إتمام دبلومة البرمجة والذكاء الاصطناعي',
                holder_name: 'اسم الطالب المعتمد',
                provider_name: 'أكاديمية EPT',
                external_proof_path: null,
                fee_egp: 0,
                fee_paid: true,
                status: 'issued',
                rights_text: 'هذه الشهادة صادرة وموثقة من أكاديمية EPT ويمكن التحقق منها عبر رمز QR.',
                block_reason: '',
                template_bg_color: bgColor,
                template_accent_color: accentColor,
                template_id: editingTemplateId || null,
                template_snapshot: null,
                print_count: 0,
                share_counts: {},
                training_hours: 24,
                issued_at: new Date().toISOString(),
                created_at: new Date().toISOString(),
              }}
            />
          </Card>
        </section>
      )}

      {/* Certificates Review & Bulk Approval */}
      {isAdmin && activeSection === 'certs' && (
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-navy-900">مراجعة وإصدار الشهادات</h2>
              <p className="text-xs text-navy-500">
                الشهادات المجانية للأكاديمية تصدر تلقائياً فور نجاح الطالب، كما يمكنك إصدار شهادة فردية يدوياً أو تعديل عدد ساعات أي شهادة.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="gold"
                onClick={() => {
                  setManualStudentId(allProfiles[0]?.id ?? '')
                  setManualHolderName(allProfiles[0]?.full_name ?? '')
                  setManualTitleAr('')
                  setManualTrainingHours('')
                  setManualTemplateId(editingTemplateId || '')
                  setManualProvider('أكاديمية EPT')
                  setManualRights('')
                  setManualErr('')
                  setManualModalOpen(true)
                }}
              >
                <Plus className="h-4 w-4" />
                إصدار شهادة فردية يدوياً
              </Button>
            {pendingCerts.length > 0 && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedCertIds(pendingCerts.map((c) => c.id))}
                >
                  تحديد كل المعلقة ({pendingCerts.length})
                </Button>
                {selectedCertIds.length > 0 && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => setSelectedCertIds([])}>
                      إلغاء التحديد
                    </Button>
                    <Button
                      size="sm"
                      variant="gold"
                      loading={bulkIssueCerts.isPending}
                      onClick={async () => {
                        await bulkIssueCerts.mutateAsync({
                          ids: selectedCertIds,
                          bgColor,
                          accentColor,
                          templateId: editingTemplateId || null,
                        })
                        setSelectedCertIds([])
                      }}
                    >
                      اعتماد المحدد ({selectedCertIds.length})
                    </Button>
                  </>
                )}
                <Button
                  size="sm"
                  variant="primary"
                  loading={bulkIssueCerts.isPending}
                  onClick={async () => {
                    await bulkIssueCerts.mutateAsync({
                      ids: pendingCerts.map((c) => c.id),
                      bgColor,
                      accentColor,
                      templateId: editingTemplateId || null,
                    })
                    setSelectedCertIds([])
                  }}
                >
                  اعتماد جميع المعلقة ({pendingCerts.length})
                </Button>
              </>
            )}
            </div>
          </div>

          <Table<Certificate>
            data={certs}
            getRowKey={(c) => c.id}
            columns={[
              {
                key: 'select',
                header: 'تحديد',
                render: (c) =>
                  c.status !== 'issued' ? (
                    <input
                      type="checkbox"
                      checked={selectedCertIds.includes(c.id)}
                      onChange={(e) =>
                        setSelectedCertIds((prev) =>
                          e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id),
                        )
                      }
                    />
                  ) : (
                    '✓'
                  ),
              },
              { key: 'holder', header: 'الطالب', render: (c) => c.holder_name },
              { key: 'title', header: 'الشهادة', render: (c) => c.title_ar },
              {
                key: 'hours',
                header: 'الساعات',
                render: (c) =>
                  c.training_hours && c.training_hours > 0 ? (
                    <span className="whitespace-nowrap font-semibold text-navy-900">{c.training_hours} ساعة</span>
                  ) : (
                    '—'
                  ),
              },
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
                key: 'activity',
                header: 'الطباعة والمشاركة',
                render: (c) => {
                  const prints = Number(c.print_count) || 0
                  const shares = (c.share_counts && typeof c.share_counts === 'object' ? c.share_counts : {}) as Record<string, number>
                  const platformLabels: Record<string, string> = {
                    linkedin: 'LinkedIn',
                    whatsapp: 'واتساب',
                    facebook: 'فيسبوك',
                    email: 'إيميل',
                  }
                  const activeShares = Object.entries(shares).filter(([, count]) => Number(count) > 0)
                  if (prints === 0 && activeShares.length === 0) {
                    return <span className="text-[11px] text-navy-400">لم تُطبع أو تُشارك بعد</span>
                  }
                  return (
                    <div className="flex flex-wrap gap-1 text-[11px]">
                      {prints > 0 && (
                        <span className="rounded-md bg-navy-100 px-2 py-0.5 font-bold text-navy-800">
                          طُبعت {prints === 1 ? 'مرة' : prints === 2 ? 'مرتين' : `${prints} مرات`}
                        </span>
                      )}
                      {activeShares.map(([plat, count]) => (
                        <span
                          key={plat}
                          className="rounded-md bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800"
                        >
                          {platformLabels[plat] ?? plat} ({count})
                        </span>
                      ))}
                    </div>
                  )
                },
              },
              {
                key: 'status',
                header: 'الحالة',
                render: (c) => (
                  <StatusBadge
                    status={c.status === 'issued' ? 'approved' : c.status === 'rejected' ? 'rejected' : 'pending'}
                    label={
                      c.status === 'issued'
                        ? 'صادرة'
                        : c.status === 'pending_fee'
                          ? 'بانتظار الرسوم'
                          : c.status === 'rejected'
                            ? 'محجوبة'
                            : 'قيد المراجعة'
                    }
                  />
                ),
              },
              {
                key: 'actions',
                header: 'الإجراء',
                render: (c) => (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setViewStudentCert(c)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      عرض الشهادة
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditCertTarget(c)
                        setEditCertHolderName(c.holder_name)
                        setEditCertTitleAr(c.title_ar)
                        setEditCertHours(c.training_hours && c.training_hours > 0 ? String(c.training_hours) : '')
                        setEditCertTemplateId(c.template_id ?? '')
                        setEditCertRefreshSnapshot(false)
                        setEditCertErr('')
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      تعديل
                    </Button>
                    {c.status !== 'issued' ? (
                      <Button
                        size="sm"
                        onClick={() =>
                          decideCert.mutate({
                            id: c.id,
                            status: 'issued',
                            feePaid: true,
                            bgColor,
                            accentColor,
                            templateId: c.template_id ?? (editingTemplateId || null),
                          })
                        }
                      >
                        {c.status === 'rejected'
                          ? 'رفع الحجب وإصدار'
                          : c.fee_egp <= 0
                            ? 'اعتماد وإصدار الشهادة'
                            : 'تأكيد الرسوم وإصدار'}
                      </Button>
                    ) : (
                      <a
                        href={`mailto:?subject=${encodeURIComponent(`شهادة معتمدة: ${c.title_ar}`)}&body=${encodeURIComponent(
                          `مرحباً ${c.holder_name}،\nتم إصدار شهادتك المعتمدة من أكاديمية EPT.\nكود التحقق: ${c.cert_code}\nرابط الشهادة: ${window.location.origin}/verify/${c.cert_code}`,
                        )}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-navy-200 px-2.5 py-1 text-xs font-semibold text-navy-800 hover:bg-navy-50"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        إرسال للإيميل
                      </a>
                    )}
                    {c.status !== 'rejected' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setBlockTargetCert(c)
                          setBlockReasonText(c.block_reason || '')
                        }}
                      >
                        <Lock className="h-3.5 w-3.5" />
                        حجب الشهادة
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="danger"
                      loading={deleteCert.isPending}
                      onClick={() => {
                        if (window.confirm(`هل تريد حذف شهادة "${c.holder_name}" (${c.cert_code})؟`)) {
                          deleteCert.mutate(c.id)
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      حذف
                    </Button>
                  </div>
                ),
              },
            ]}
          />
        </section>
      )}

      {/* View Student Certificate Modal */}
      {viewStudentCert && (
        <div
          onClick={() => setViewStudentCert(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/65 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-navy-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-navy-900">
                  شهادة الطالب: {viewStudentCert.holder_name}
                </h3>
                <p className="text-xs text-navy-500">
                  عدد مرات الطباعة: <strong>{Number(viewStudentCert.print_count) || 0}</strong>
                  {viewStudentCert.share_counts &&
                    Object.entries(viewStudentCert.share_counts).filter(([, v]) => Number(v) > 0).length > 0 && (
                      <>
                        {' '}
                        • مشاركة على:{' '}
                        <strong>
                          {Object.entries(viewStudentCert.share_counts)
                            .filter(([, v]) => Number(v) > 0)
                            .map(([k, v]) => {
                              const names: Record<string, string> = {
                                linkedin: 'LinkedIn',
                                whatsapp: 'واتساب',
                                facebook: 'فيسبوك',
                                email: 'إيميل',
                              }
                              return `${names[k] ?? k} (${v})`
                            })
                            .join('، ')}
                        </strong>
                      </>
                    )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewStudentCert(null)}
                className="rounded-lg p-1 text-navy-500 hover:bg-navy-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <CertificateCard cert={viewStudentCert} />
          </div>
        </div>
      )}

      {/* Block Certificate with Reason Modal */}
      {blockTargetCert && (
        <div
          onClick={() => setBlockTargetCert(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/65 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-navy-100 pb-3">
              <h3 className="flex items-center gap-2 text-base font-bold text-rose-800">
                <Lock className="h-4 w-4" />
                حجب شهادة: {blockTargetCert.holder_name}
              </h3>
              <button
                type="button"
                onClick={() => setBlockTargetCert(null)}
                className="rounded-lg p-1 text-navy-500 hover:bg-navy-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <Textarea
              label="رسالة السبب التي ستظهر للطالب"
              rows={3}
              required
              placeholder="مثال: يرجى مراجعة الإدارة أو استكمال الحضور العملي لتفعيل الشهادة"
              value={blockReasonText}
              onChange={(e) => setBlockReasonText(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setBlockTargetCert(null)}>
                إلغاء
              </Button>
              <Button
                type="button"
                size="sm"
                variant="danger"
                loading={decideCert.isPending}
                onClick={async () => {
                  await decideCert.mutateAsync({
                    id: blockTargetCert.id,
                    status: 'rejected',
                    blockReason: blockReasonText.trim() || 'تم حجب الشهادة مؤقتاً من الإدارة.',
                  })
                  setBlockTargetCert(null)
                  setBlockReasonText('')
                }}
              >
                تأكيد الحجب وإرسال الرسالة
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Manual Certificate Issuance Modal */}
      {manualModalOpen && (
        <div
          onClick={() => setManualModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/65 p-4 backdrop-blur-sm"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault()
              if (!manualStudentId) {
                setManualErr('يرجى اختيار الطالب أولاً.')
                return
              }
              if (!manualHolderName.trim() || !manualTitleAr.trim()) {
                setManualErr('يرجى إدخال اسم الطالب وعنوان الشهادة.')
                return
              }
              setManualErr('')
              try {
                await issueManualCert.mutateAsync({
                  studentId: manualStudentId,
                  holderName: manualHolderName.trim(),
                  titleAr: manualTitleAr.trim(),
                  providerName: manualProvider.trim() || 'أكاديمية EPT',
                  trainingHours:
                    manualTrainingHours.trim() !== ''
                      ? Math.max(0, Math.round(Number(manualTrainingHours) || 0)) || null
                      : null,
                  templateId: manualTemplateId || null,
                  bgColor,
                  accentColor,
                  rightsText: manualRights.trim() || undefined,
                })
                setManualModalOpen(false)
              } catch (err) {
                setManualErr(err instanceof Error ? err.message : 'تعذر إصدار الشهادة يدوياً')
              }
            }}
            className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-navy-100 pb-3">
              <h3 className="flex items-center gap-2 text-base font-bold text-navy-900">
                <Award className="h-5 w-5 text-gold-600" />
                إصدار شهادة فردية يدوياً
              </h3>
              <button
                type="button"
                onClick={() => setManualModalOpen(false)}
                className="rounded-lg p-1 text-navy-500 hover:bg-navy-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <Select
              label="اختر الطالب *"
              required
              placeholder="اختر طالباً من القائمة"
              value={manualStudentId}
              onChange={(e) => {
                const id = e.target.value
                setManualStudentId(id)
                const found = allProfiles.find((p) => p.id === id)
                if (found) setManualHolderName(found.full_name)
              }}
              options={allProfiles.map((p) => ({
                value: p.id,
                label: `${p.full_name}${p.phone ? ` — ${p.phone}` : ''}`,
              }))}
            />
            <Input
              label="الاسم الذي سيظهر على الشهادة *"
              required
              value={manualHolderName}
              onChange={(e) => setManualHolderName(e.target.value)}
            />
            <Input
              label="عنوان الشهادة *"
              required
              placeholder="مثال: شهادة إتمام دورة البرمجة بلغة Python"
              value={manualTitleAr}
              onChange={(e) => setManualTitleAr(e.target.value)}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="عدد الساعات التدريبية (اختياري)"
                hint="اتركه فارغاً لإخفاء الساعات"
                type="number"
                min="0"
                placeholder="مثال: 24"
                value={manualTrainingHours}
                onChange={(e) => setManualTrainingHours(e.target.value)}
                dir="ltr"
              />
              <Input
                label="الجهة المانحة"
                value={manualProvider}
                onChange={(e) => setManualProvider(e.target.value)}
              />
            </div>
            {templates.length > 0 && (
              <Select
                label="قالب تصميم الشهادة (اختياري)"
                placeholder="التصميم الافتراضي"
                value={manualTemplateId}
                onChange={(e) => setManualTemplateId(e.target.value)}
                options={templates.map((t) => ({
                  value: t.id,
                  label: `${t.name_ar}${t.is_default ? ' (الافتراضي)' : ''}`,
                }))}
              />
            )}
            <Textarea
              label="نص الحقوق أسفل الشهادة (اختياري)"
              rows={2}
              value={manualRights}
              onChange={(e) => setManualRights(e.target.value)}
            />
            {manualErr && <p className="text-xs font-bold text-rose-600">{manualErr}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setManualModalOpen(false)}>
                إلغاء
              </Button>
              <Button type="submit" size="sm" variant="gold" loading={issueManualCert.isPending}>
                إصدار الشهادة فوراً
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Existing Certificate Modal */}
      {editCertTarget && (
        <div
          onClick={() => setEditCertTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/65 p-4 backdrop-blur-sm"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault()
              if (!editCertHolderName.trim() || !editCertTitleAr.trim()) {
                setEditCertErr('يرجى إدخال اسم الطالب وعنوان الشهادة.')
                return
              }
              setEditCertErr('')
              try {
                await updateCert.mutateAsync({
                  id: editCertTarget.id,
                  holderName: editCertHolderName.trim(),
                  titleAr: editCertTitleAr.trim(),
                  trainingHours:
                    editCertHours.trim() !== ''
                      ? Math.max(0, Math.round(Number(editCertHours) || 0)) || null
                      : null,
                  templateId: editCertTemplateId || null,
                  refreshSnapshot: editCertRefreshSnapshot || editCertTemplateId !== (editCertTarget.template_id ?? ''),
                })
                setEditCertTarget(null)
              } catch (err) {
                setEditCertErr(err instanceof Error ? err.message : 'تعذر حفظ تعديلات الشهادة')
              }
            }}
            className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-navy-100 pb-3">
              <h3 className="flex items-center gap-2 text-base font-bold text-navy-900">
                <Pencil className="h-4 w-4 text-gold-600" />
                تعديل الشهادة ({editCertTarget.cert_code})
              </h3>
              <button
                type="button"
                onClick={() => setEditCertTarget(null)}
                className="rounded-lg p-1 text-navy-500 hover:bg-navy-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <Input
              label="اسم الطالب على الشهادة *"
              required
              value={editCertHolderName}
              onChange={(e) => setEditCertHolderName(e.target.value)}
            />
            <Input
              label="عنوان الشهادة *"
              required
              value={editCertTitleAr}
              onChange={(e) => setEditCertTitleAr(e.target.value)}
            />
            <Input
              label="عدد الساعات التدريبية (اتركه فارغاً لإخفاء الساعات)"
              type="number"
              min="0"
              placeholder="مثال: 24"
              value={editCertHours}
              onChange={(e) => setEditCertHours(e.target.value)}
              dir="ltr"
            />
            {templates.length > 0 && (
              <>
                <Select
                  label="قالب التصميم"
                  placeholder="الاحتفاظ بالتصميم الحالي"
                  value={editCertTemplateId}
                  onChange={(e) => setEditCertTemplateId(e.target.value)}
                  options={templates.map((t) => ({
                    value: t.id,
                    label: `${t.name_ar}${t.is_default ? ' (الافتراضي)' : ''}`,
                  }))}
                />
                {editCertTemplateId && (
                  <Checkbox
                    label="تحديث لقطة التصميم المحفوظة (Snapshot) بأحدث تعديلات القالب"
                    checked={editCertRefreshSnapshot}
                    onChange={(e) => setEditCertRefreshSnapshot(e.target.checked)}
                  />
                )}
              </>
            )}
            {editCertErr && <p className="text-xs font-bold text-rose-600">{editCertErr}</p>}
            <div className="flex justify-end gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setEditCertTarget(null)}>
                إلغاء
              </Button>
              <Button type="submit" size="sm" variant="gold" loading={updateCert.isPending}>
                حفظ التعديلات
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Visual Certificate Template Picker Modal */}
      {templatePickerTarget && (
        <div
          onClick={() => setTemplatePickerTarget(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] w-full max-w-3xl space-y-4 overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-navy-100 pb-3">
              <div>
                <h3 className="flex items-center gap-2 text-lg font-bold text-navy-900">
                  <Palette className="h-5 w-5 text-gold-600" />
                  اختر تصميم الشهادة المناسب
                </h3>
                <p className="text-xs text-navy-500">
                  اضغط على أي قالب لاختياره فوراً أو أنشئ قالباً جديداً.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTemplatePickerTarget(null)}
                className="rounded-lg p-1 text-navy-500 hover:bg-navy-50"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
              {/* Blank / Default option */}
              <button
                type="button"
                onClick={() => {
                  if (templatePickerTarget === 'editor') {
                    loadTemplateIntoEditor('')
                  } else if (templatePickerTarget === 'examForm') {
                    setExamTemplateId('')
                  } else {
                    setEditExamTemplateId('')
                  }
                  setTemplatePickerTarget(null)
                }}
                className="flex aspect-[1.414/1] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-navy-200 bg-navy-50/40 p-4 text-center transition hover:border-gold-400 hover:bg-gold-50/40"
              >
                <Plus className="h-7 w-7 text-navy-700" />
                <span className="text-xs font-bold text-navy-900">
                  {templatePickerTarget === 'editor' ? 'إنشاء قالب شهادة جديد' : 'استخدام التصميم الافتراضي'}
                </span>
              </button>

              {templates.map((tpl) => {
                const thumbUrl = tpl.bg_image_path ? publicMediaUrl(tpl.bg_image_path) : null
                const isSelected =
                  (templatePickerTarget === 'editor' && editingTemplateId === tpl.id) ||
                  (templatePickerTarget === 'examForm' && examTemplateId === tpl.id) ||
                  (templatePickerTarget === 'currentExam' && editExamTemplateId === tpl.id)

                return (
                  <div
                    key={tpl.id}
                    className={`group relative overflow-hidden rounded-2xl border-2 transition ${
                      isSelected ? 'border-gold-500 ring-2 ring-gold-300' : 'border-navy-100 hover:border-navy-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (templatePickerTarget === 'editor') {
                          loadTemplateIntoEditor(tpl.id)
                        } else if (templatePickerTarget === 'examForm') {
                          setExamTemplateId(tpl.id)
                        } else {
                          setEditExamTemplateId(tpl.id)
                        }
                        setTemplatePickerTarget(null)
                      }}
                      className="w-full text-right"
                    >
                      <div
                        className="relative aspect-[1.414/1] w-full overflow-hidden"
                        style={{ backgroundColor: tpl.bg_color, borderBottom: `3px solid ${tpl.accent_color}` }}
                      >
                        {thumbUrl ? (
                          <img src={thumbUrl} alt={tpl.name_ar} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center gap-1 p-3 text-white">
                            <Award className="h-6 w-6" style={{ color: tpl.accent_color }} />
                            <span className="text-[11px] font-bold">EPT CERTIFICATE</span>
                          </div>
                        )}
                        {tpl.is_default && (
                          <span className="absolute top-2 right-2 rounded-full bg-gold-400 px-2 py-0.5 text-[10px] font-bold text-navy-950 shadow">
                            الافتراضي
                          </span>
                        )}
                      </div>
                      <div className="bg-white p-2.5">
                        <p className="truncate text-xs font-bold text-navy-900">{tpl.name_ar}</p>
                      </div>
                    </button>
                    {templatePickerTarget === 'editor' && (
                      <button
                        type="button"
                        title="حذف القالب"
                        onClick={async (e) => {
                          e.stopPropagation()
                          if (!window.confirm(`هل تريد حذف قالب "${tpl.name_ar}"؟`)) return
                          await deleteTemplate.mutateAsync(tpl.id)
                          if (editingTemplateId === tpl.id) loadTemplateIntoEditor('')
                        }}
                        className="absolute top-2 left-2 rounded-lg bg-rose-600/90 p-1.5 text-white opacity-90 hover:bg-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
