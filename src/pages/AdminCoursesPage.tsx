import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Award, BookOpen, Eye, EyeOff, FolderKanban, Globe2, KeyRound, Lock, Palette, Plus, Trash2 } from 'lucide-react'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { Checkbox, FileInput, Input, Select, Textarea } from '@/components/ui/Input'
import { Table } from '@/components/ui/Table'
import { useAuth } from '@/features/auth/useAuth'
import {
  lessonTypeLabels,
  useCourseLessons,
  useCreateLesson,
  useDeleteLesson,
  type LessonType,
} from '@/features/courses/useCourseLessons'
import {
  useCourses,
  useDeleteCourse,
  useDeleteDepartment,
  useDepartments,
  useSaveCourse,
  useSaveDepartment,
  type CourseWithDepartment,
} from '@/features/courses/useCourses'
import { useAllExamsAdmin, useCertificateTemplates, useSaveExam } from '@/features/exams/useExams'
import { publicMediaUrl, uploadPublicMedia } from '@/lib/storage'
import { formatEgp } from '@/lib/utils'
import type { ExamAccessMode } from '@/types/db'

export function AdminCoursesPage() {
  const { user, isAdmin } = useAuth()
  const { data: courses = [], isLoading } = useCourses(true)
  const { data: departments = [] } = useDepartments(true)
  const { data: exams = [] } = useAllExamsAdmin()
  const { data: templates = [] } = useCertificateTemplates()
  const saveCourse = useSaveCourse()
  const saveExam = useSaveExam()
  const deleteCourse = useDeleteCourse()
  const saveDept = useSaveDepartment()
  const deleteDept = useDeleteDepartment()

  // Department management state
  const [newDeptNameAr, setNewDeptNameAr] = useState('')
  const [newDeptNameEn, setNewDeptNameEn] = useState('')
  const [newDeptSlug, setNewDeptSlug] = useState('')
  const [deptNameEdits, setDeptNameEdits] = useState<Record<string, string>>({})
  const [lessonsCourse, setLessonsCourse] = useState<CourseWithDepartment | null>(null)

  // Course form state
  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | undefined>(undefined)
  const [departmentId, setDepartmentId] = useState('')
  const [trackAr, setTrackAr] = useState('')
  const [gradeTag, setGradeTag] = useState('')
  const [titleAr, setTitleAr] = useState('')
  const [titleEn, setTitleEn] = useState('')
  const [descriptionAr, setDescriptionAr] = useState('')
  const [priceEgp, setPriceEgp] = useState('0')
  const [compareAtPriceEgp, setCompareAtPriceEgp] = useState('')
  const [discountLabelAr, setDiscountLabelAr] = useState('')
  const [durationText, setDurationText] = useState('')
  const [trainingHours, setTrainingHours] = useState('')
  const [isPublished, setIsPublished] = useState(true)
  const [requireInviteCode, setRequireInviteCode] = useState(false)
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [existingCover, setExistingCover] = useState<string | null>(null)

  // Course certificate & exam eligibility settings
  const [hasCourseCert, setHasCourseCert] = useState(true)
  const [linkedExamId, setLinkedExamId] = useState<string | null>(null)
  const [certTemplateId, setCertTemplateId] = useState('')
  const [certTitleAr, setCertTitleAr] = useState('')
  const [certFeeEgp, setCertFeeEgp] = useState('0')
  const [certAccessMode, setCertAccessMode] = useState<ExamAccessMode | ''>('')
  const [certAccessCode, setCertAccessCode] = useState('')
  const [certFormError, setCertFormError] = useState('')
  const [courseSavedFeedback, setCourseSavedFeedback] = useState('')

  function startEdit(course: CourseWithDepartment) {
    setEditingId(course.id)
    setDepartmentId(course.department_id)
    setTrackAr(course.track_ar ?? '')
    setGradeTag(course.grade_tag ?? '')
    setTitleAr(course.title_ar)
    setTitleEn(course.title_en ?? '')
    setDescriptionAr(course.description_ar)
    setPriceEgp(String(course.price_egp))
    setCompareAtPriceEgp(course.compare_at_price_egp ? String(course.compare_at_price_egp) : '')
    setDiscountLabelAr(course.discount_label_ar ?? '')
    setDurationText(course.duration_text)
    setTrainingHours(course.training_hours && course.training_hours > 0 ? String(course.training_hours) : '')
    setIsPublished(course.is_published)
    setRequireInviteCode(Boolean(course.require_invite_code))
    setExistingCover(course.cover_path)
    setCoverFile(null)
    setCertFormError('')
    setCourseSavedFeedback('')

    const linked = exams.find((ex) => ex.course_id === course.id && ex.exam_kind === 'academy') ?? null
    if (linked) {
      setHasCourseCert(true)
      setLinkedExamId(linked.id)
      setCertTemplateId(linked.template_id ?? '')
      setCertTitleAr(linked.certificate_title_ar ?? '')
      setCertFeeEgp(String(linked.certificate_fee_egp ?? 0))
      setCertAccessMode(linked.access_mode ?? 'course_completed_only')
      setCertAccessCode(linked.access_code ?? '')
    } else {
      setHasCourseCert(false)
      setLinkedExamId(null)
      setCertTemplateId('')
      setCertTitleAr('')
      setCertFeeEgp('0')
      setCertAccessMode('')
      setCertAccessCode('')
    }
  }

  function resetForm() {
    setEditingId(undefined)
    setDepartmentId(departments[0]?.id ?? '')
    setTrackAr('')
    setGradeTag('')
    setTitleAr('')
    setTitleEn('')
    setDescriptionAr('')
    setPriceEgp('0')
    setCompareAtPriceEgp('')
    setDiscountLabelAr('')
    setDurationText('')
    setTrainingHours('')
    setIsPublished(true)
    setRequireInviteCode(false)
    setExistingCover(null)
    setCoverFile(null)
    setHasCourseCert(true)
    setLinkedExamId(null)
    setCertTemplateId('')
    setCertTitleAr('')
    setCertFeeEgp('0')
    setCertAccessMode('')
    setCertAccessCode('')
    setCertFormError('')
  }

  async function handleAddDepartment(e: FormEvent) {
    e.preventDefault()
    if (!newDeptNameAr.trim()) return
    const slug =
      newDeptSlug.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '') ||
      `dept-${Date.now().toString(36)}`
    await saveDept.mutateAsync({
      slug,
      name_ar: newDeptNameAr.trim(),
      name_en: newDeptNameEn.trim() || slug,
      sort_order: departments.length + 1,
      is_active: true,
    })
    setNewDeptNameAr('')
    setNewDeptNameEn('')
    setNewDeptSlug('')
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const dept = departmentId || departments[0]?.id
    if (!dept) return
    if (hasCourseCert && !certAccessMode) {
      setCertFormError(
        'يرجى اختيار شرط الحصول على شهادة الدورة (واحد من الخيارات الثلاثة) قبل حفظ الدورة.'
      )
      return
    }
    setCertFormError('')
    setCourseSavedFeedback('')

    const coverPath = coverFile ? await uploadPublicMedia(coverFile, 'courses') : existingCover
    const parsedHours =
      trainingHours.trim() !== '' ? Math.max(0, Math.round(Number(trainingHours) || 0)) || null : null

    const savedCourse = await saveCourse.mutateAsync({
      id: editingId,
      department_id: dept,
      track_ar: trackAr.trim(),
      grade_tag: gradeTag.trim(),
      title_ar: titleAr.trim(),
      title_en: titleEn.trim() || null,
      description_ar: descriptionAr.trim(),
      price_egp: Number(priceEgp) || 0,
      compare_at_price_egp: compareAtPriceEgp.trim() ? Number(compareAtPriceEgp) || null : null,
      discount_label_ar: discountLabelAr.trim(),
      duration_text: durationText.trim(),
      training_hours: parsedHours,
      cover_path: coverPath,
      is_published: isPublished,
      require_invite_code: requireInviteCode,
    })

    if (hasCourseCert && certAccessMode && savedCourse?.id) {
      const existingLinked = linkedExamId ? exams.find((ex) => ex.id === linkedExamId) : null
      await saveExam.mutateAsync({
        ...(linkedExamId ? { id: linkedExamId } : {}),
        title_ar: existingLinked?.title_ar || `اختبار شهادة: ${savedCourse.title_ar}`,
        course_id: savedCourse.id,
        exam_kind: 'academy',
        certificate_title_ar: certTitleAr.trim() || `شهادة إتمام: ${savedCourse.title_ar}`,
        certificate_fee_egp: Math.max(0, Number(certFeeEgp) || 0),
        training_hours: parsedHours,
        template_id: certTemplateId || null,
        access_mode: certAccessMode,
        access_code: certAccessMode === 'code_or_proof' ? certAccessCode.trim() : '',
        is_published: isPublished,
        ...(linkedExamId ? {} : { created_by: user?.id ?? null }),
      })
      setCourseSavedFeedback(
        `تم حفظ الدورة "${savedCourse.title_ar}" وإعدادات شهادتها واختبارها بنجاح! يمكنك إضافة أسئلة الامتحان الآن من صفحة الامتحانات والشهادات.`
      )
    } else {
      setCourseSavedFeedback(`تم حفظ الدورة "${savedCourse.title_ar}" بنجاح.`)
    }

    resetForm()
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-navy-900">إدارة الأقسام والدورات</h1>

      {isAdmin && (
        <CollapsibleSection
          title="إدارة الأقسام الرئيسية (تعديل / حجب / حذف / إضافة)"
          subtitle="تحكم كامل في أسماء الأقسام، إظهارها أو حجبها عن الطلاب، أو إضافة أقسام جديدة"
          badge={`${departments.length} قسم`}
          icon={<FolderKanban className="h-5 w-5" />}
          defaultOpen={false}
        >
          <div className="space-y-5">
            <form onSubmit={handleAddDepartment} className="grid gap-3 rounded-xl bg-navy-50/50 p-4 sm:grid-cols-4 items-end">
              <Input
                label="اسم القسم (عربي) *"
                required
                placeholder="مثال: قسم الجرافيك"
                value={newDeptNameAr}
                onChange={(e) => setNewDeptNameAr(e.target.value)}
              />
              <Input
                label="الاسم بالإنجليزية"
                placeholder="Graphic Design"
                value={newDeptNameEn}
                onChange={(e) => setNewDeptNameEn(e.target.value)}
                dir="ltr"
              />
              <Input
                label="المعرف (Slug إنجليزي)"
                placeholder="graphic"
                value={newDeptSlug}
                onChange={(e) => setNewDeptSlug(e.target.value)}
                dir="ltr"
              />
              <Button type="submit" variant="gold" loading={saveDept.isPending}>
                إضافة قسم جديد
              </Button>
            </form>

            <div className="space-y-2">
              {departments.map((dept) => (
                <div
                  key={dept.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-100 bg-white p-3"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={deptNameEdits[dept.id] ?? dept.name_ar}
                      onChange={(e) => setDeptNameEdits((m) => ({ ...m, [dept.id]: e.target.value }))}
                      className="h-9 rounded-lg border border-navy-200 px-3 text-xs font-bold text-navy-900"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        saveDept.mutate({
                          id: dept.id,
                          slug: dept.slug,
                          name_ar: (deptNameEdits[dept.id] ?? dept.name_ar).trim(),
                          name_en: dept.name_en,
                        })
                      }
                    >
                      حفظ الاسم
                    </Button>
                    <StatusBadge
                      status={dept.is_active ? 'approved' : 'rejected'}
                      label={dept.is_active ? 'ظاهر للطلاب' : 'محجوب'}
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        saveDept.mutate({
                          id: dept.id,
                          slug: dept.slug,
                          name_ar: dept.name_ar,
                          name_en: dept.name_en,
                          is_active: !dept.is_active,
                        })
                      }
                    >
                      {dept.is_active ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      {dept.is_active ? 'حجب القسم' : 'إظهار القسم'}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        if (window.confirm(`هل تريد حذف قسم "${dept.name_ar}"؟ (يجب نقل أو حذف دوراته أولاً)`)) {
                          deleteDept.mutate(dept.id)
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      حذف
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </CollapsibleSection>
      )}

      <CollapsibleSection
        title={editingId ? 'تعديل دورة' : 'إضافة دورة جديدة'}
        subtitle="اضغط هنا لفتح نموذج إضافة أو تعديل الدورة والمسار والصف الدراسي"
        open={formOpen || Boolean(editingId)}
        onToggle={(next) => {
          setFormOpen(next)
          if (!next && editingId) setEditingId(undefined)
        }}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="القسم الرئيسي"
              value={departmentId || departments[0]?.id || ''}
              onChange={(e) => setDepartmentId(e.target.value)}
              options={departments.map((d) => ({ value: d.id, label: d.name_ar }))}
            />
            <Input
              label="المسار الفرعي (مثل: طلاب البكالوريا / تمهيدي حاسبات ومعلومات)"
              placeholder="طلاب البكالوريا (منهج QUREO)"
              value={trackAr}
              onChange={(e) => setTrackAr(e.target.value)}
            />
            <Input
              label="الصف / المستوى (اختياري — مثال: الصف الأول الثانوي)"
              placeholder="الصف الأول الثانوي"
              value={gradeTag}
              onChange={(e) => setGradeTag(e.target.value)}
            />
            <Input label="اسم الدورة (عربي)" required value={titleAr} onChange={(e) => setTitleAr(e.target.value)} />
            <Input label="اسم الدورة (إنجليزي - اختياري)" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} dir="ltr" />
            <Input label="السعر الحالي (ج.م)" type="number" min="0" step="0.01" required value={priceEgp} onChange={(e) => setPriceEgp(e.target.value)} dir="ltr" />
            <Input
              label="السعر قبل الخصم (اختياري — لتفعيل التخفيض)"
              type="number"
              min="0"
              step="0.01"
              placeholder="مثال: 600"
              value={compareAtPriceEgp}
              onChange={(e) => setCompareAtPriceEgp(e.target.value)}
              dir="ltr"
            />
            <Input
              label="شارة التخفيض (اختياري — مثال: خصم 50%)"
              placeholder="خصم 50% لفترة محدودة"
              value={discountLabelAr}
              onChange={(e) => setDiscountLabelAr(e.target.value)}
            />
            <Input label="المدة" value={durationText} onChange={(e) => setDurationText(e.target.value)} />
            <Input
              label="عدد الساعات التدريبية (اختياري — للشهادة)"
              type="number"
              min="0"
              placeholder="مثال: 24"
              value={trainingHours}
              onChange={(e) => setTrainingHours(e.target.value)}
              dir="ltr"
            />
          </div>

          <Textarea label="الوصف" rows={2} value={descriptionAr} onChange={(e) => setDescriptionAr(e.target.value)} />

          <FileInput
            label="صورة غلاف الدورة (اختياري)"
            currentUrl={publicMediaUrl(existingCover)}
            file={coverFile}
            onChange={setCoverFile}
          />

          <Checkbox label="منشورة للطلاب (غير محجوبة)" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />

          <div className="space-y-1.5 rounded-xl border border-amber-300 bg-amber-50/70 p-3">
            <Checkbox
              label="يتطلب إدخال كود دعوة (من ليدر الدفعة) لتفعيل الاشتراك"
              checked={requireInviteCode}
              onChange={(e) => setRequireInviteCode(e.target.checked)}
            />
            <p className="text-[11px] text-amber-900">
              عند التفعيل سيظهر للطلاب بجانب رابط الاشتراك: «لكي يتم تفعيل الاشتراك يجب إدخال كود الدعوة (من ليدر الدفعة)». توليد أكواد الدعوة وربطها بهذه الدورة فقط يتم من{' '}
              <Link to="/admin/promo" className="font-bold underline">
                صفحة أكواد الخصم والمسوّقين
              </Link>
              .
            </p>
          </div>

          {/* Course Certificate & Eligibility Rules Section */}
          <div className="space-y-4 rounded-2xl border-2 border-gold-300/80 bg-gold-50/40 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-gold-600" />
                <div>
                  <h3 className="text-sm font-extrabold text-navy-950">
                    إعدادات شهادة واختبار الدورة
                  </h3>
                  <p className="text-[11px] text-navy-600">
                    اختر إسطمبة الشهادة الخاصة بالدورة، وحدد شرط دخول الامتحان والحصول على الشهادة.
                  </p>
                </div>
              </div>
              <Checkbox
                label="تخصيص شهادة واختبار إلكتروني لهذه الدورة"
                checked={hasCourseCert}
                onChange={(e) => {
                  setHasCourseCert(e.target.checked)
                  setCertFormError('')
                }}
              />
            </div>

            {hasCourseCert && (
              <div className="space-y-4 border-t border-gold-200 pt-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="اسم الشهادة التي ستصدر (اختياري)"
                    placeholder={titleAr ? `شهادة إتمام: ${titleAr}` : 'مثال: شهادة إتمام دبلومة البرمجة'}
                    value={certTitleAr}
                    onChange={(e) => setCertTitleAr(e.target.value)}
                  />
                  <Input
                    label="رسوم الشهادة (ج.م — 0 للمجانية)"
                    type="number"
                    min="0"
                    value={certFeeEgp}
                    onChange={(e) => setCertFeeEgp(e.target.value)}
                    dir="ltr"
                  />
                </div>

                {/* Visual Certificate Template Picker */}
                <div className="space-y-2">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-navy-900">
                    <Palette className="h-4 w-4 text-gold-600" />
                    <span>اختر إسطمبة الشهادة الخاصة بهذه الدورة:</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                    <button
                      type="button"
                      onClick={() => setCertTemplateId('')}
                      className={`flex aspect-[1.414/1] flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed p-3 text-center text-[11px] font-bold transition ${
                        !certTemplateId
                          ? 'border-gold-500 bg-gold-50 text-navy-950 ring-2 ring-gold-300'
                          : 'border-navy-200 bg-white text-navy-600 hover:border-gold-300'
                      }`}
                    >
                      <Plus className="h-5 w-5 text-navy-700" />
                      <span>التصميم الافتراضي</span>
                    </button>
                    {templates.map((tpl) => {
                      const thumbUrl = tpl.bg_image_path ? publicMediaUrl(tpl.bg_image_path) : null
                      const active = certTemplateId === tpl.id
                      return (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => setCertTemplateId(tpl.id)}
                          className={`overflow-hidden rounded-xl border-2 text-right transition ${
                            active
                              ? 'border-gold-500 ring-2 ring-gold-300'
                              : 'border-navy-100 hover:border-navy-300'
                          }`}
                        >
                          <div
                            className="relative aspect-[1.414/1] w-full overflow-hidden"
                            style={{ backgroundColor: tpl.bg_color, borderBottom: `3px solid ${tpl.accent_color}` }}
                          >
                            {thumbUrl ? (
                              <img src={thumbUrl} alt={tpl.name_ar} className="h-full w-full object-cover" />
                            ) : (
                              <div className="flex h-full w-full flex-col items-center justify-center p-2 text-white">
                                <Award className="h-5 w-5" style={{ color: tpl.accent_color }} />
                              </div>
                            )}
                          </div>
                          <p className="truncate bg-white px-2 py-1 text-[10px] font-bold text-navy-900">
                            {tpl.name_ar}
                          </p>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Mandatory 3-Option Eligibility Choice */}
                <div className="space-y-2.5">
                  <p className="text-xs font-extrabold text-navy-950">
                    شرط دخول الامتحان والحصول على الشهادة *{' '}
                    <span className="font-semibold text-rose-600">(إجباري — اختر خياراً واحداً)</span>
                  </p>

                  <div className="grid gap-2.5 md:grid-cols-3">
                    {(
                      [
                        {
                          value: 'course_completed_only' as const,
                          icon: Lock,
                          title: 'حصري لطلاب الدورة بعد إتمامها فقط',
                          desc: 'لا يمكن لأي شخص دخول الامتحان أو أخذ الشهادة إلا بعد الاشتراك المعتمد في الدورة، سداد رسومها، وإنهاء جميع دروسها.',
                        },
                        {
                          value: 'open' as const,
                          icon: Globe2,
                          title: 'متاح للجميع (حتى لغير المسجلين)',
                          desc: 'يستطيع أي طالب مسجل في الموقع دخول الامتحان والحصول على الشهادة حتى لو لم يشترك في الدورة.',
                        },
                        {
                          value: 'code_or_proof' as const,
                          icon: KeyRound,
                          title: 'لطلاب الدورة + غير المسجلين بكود أو إثبات',
                          desc: 'طالب الدورة يدخل مباشرة، وأي شخص لم يسجل فيها يجب عليه إدخال كود اجتياز أو رفع إثبات اجتياز الدورة للمراجعة.',
                        },
                      ] as const
                    ).map((opt) => {
                      const Icon = opt.icon
                      const active = certAccessMode === opt.value
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => {
                            setCertAccessMode(opt.value)
                            setCertFormError('')
                          }}
                          className={`flex flex-col items-start gap-2 rounded-xl border-2 p-3.5 text-right transition ${
                            active
                              ? 'border-gold-500 bg-navy-950 text-white shadow-sm ring-2 ring-gold-300/70'
                              : 'border-navy-100 bg-white text-navy-900 hover:border-gold-300'
                          }`}
                        >
                          <div className="flex w-full items-center justify-between gap-2">
                            <span
                              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                                active ? 'bg-gold-400 text-navy-950' : 'bg-navy-50 text-navy-700'
                              }`}
                            >
                              <Icon className="h-4 w-4" />
                            </span>
                            <span
                              className={`h-4 w-4 rounded-full border-2 ${
                                active ? 'border-gold-400 bg-gold-400' : 'border-navy-300'
                              }`}
                            />
                          </div>
                          <p className={`text-xs font-extrabold ${active ? 'text-gold-300' : 'text-navy-950'}`}>
                            {opt.title}
                          </p>
                          <p className={`text-[11px] leading-relaxed ${active ? 'text-navy-100' : 'text-navy-600'}`}>
                            {opt.desc}
                          </p>
                        </button>
                      )
                    })}
                  </div>

                  {certAccessMode === 'code_or_proof' && (
                    <div className="rounded-xl border border-gold-300 bg-white p-3">
                      <Input
                        label="كود اجتياز الدورة لغير المسجلين (اختياري)"
                        hint="أدخل كوداً مثل PASS-2026 لفتح الامتحان فوراً لمن يمتلكه، أو اتركه فارغاً للاكتفاء برفع إثبات الاجتياز ومراجعة الأدمن"
                        placeholder="مثال: EPT-PASS-2026"
                        value={certAccessCode}
                        onChange={(e) => setCertAccessCode(e.target.value)}
                        dir="ltr"
                      />
                    </div>
                  )}

                  {certFormError && (
                    <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                      {certFormError}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {courseSavedFeedback && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
              <span>{courseSavedFeedback}</span>
              <Link to="/admin/exams" className="rounded-lg bg-emerald-700 px-3 py-1.5 text-white hover:bg-emerald-600">
                إدارة أسئلة الامتحان والشهادات ←
              </Link>
            </div>
          )}

          <div className="flex gap-2">
            <Button type="submit" loading={saveCourse.isPending || saveExam.isPending}>
              {editingId ? 'حفظ التعديلات' : 'إضافة الدورة'}
            </Button>
            {editingId && <Button variant="outline" onClick={resetForm}>إلغاء</Button>}
          </div>
        </form>
      </CollapsibleSection>

      <CollapsibleSection
        title="قائمة الدورات الحالية"
        subtitle="عرض، تعديل، إدارة الدروس، حجب أو حذف الدورات"
        badge={`${courses.length} دورة`}
        icon={<BookOpen className="h-5 w-5" />}
        defaultOpen={false}
      >
      {isLoading ? (
        <p className="text-sm text-navy-500">جاري تحميل الدورات...</p>
      ) : (
        <Table<CourseWithDepartment>
          data={courses}
          getRowKey={(row) => row.id}
          columns={[
            { key: 'title', header: 'الدورة', render: (row) => row.title_ar },
            { key: 'dept', header: 'القسم', render: (row) => row.departments?.name_ar ?? '—' },
            { key: 'track', header: 'المسار / الصف', render: (row) => [row.track_ar, row.grade_tag].filter(Boolean).join(' — ') || '—' },
            {
              key: 'price',
              header: 'السعر والتخفيض',
              render: (row) => (
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-navy-900">{formatEgp(row.price_egp)}</span>
                    {row.compare_at_price_egp && row.compare_at_price_egp > row.price_egp && (
                      <span className="text-xs text-navy-400 line-through">
                        {formatEgp(row.compare_at_price_egp)}
                      </span>
                    )}
                  </div>
                  {(row.discount_label_ar || (row.compare_at_price_egp && row.compare_at_price_egp > row.price_egp)) && (
                    <span className="inline-block rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                      {row.discount_label_ar ||
                        `خصم ${Math.round(((row.compare_at_price_egp! - row.price_egp) / row.compare_at_price_egp!) * 100)}%`}
                    </span>
                  )}
                </div>
              ),
            },
            {
              key: 'status',
              header: 'الحالة',
              render: (row) => (
                <StatusBadge
                  status={row.is_published ? 'approved' : 'cancelled'}
                  label={row.is_published ? 'منشورة' : 'محجوبة'}
                />
              ),
            },
            {
              key: 'actions',
              header: 'إدارة',
              render: (row) => (
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="gold" onClick={() => setLessonsCourse(row)}>
                    <BookOpen className="h-3.5 w-3.5" />
                    الدروس
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => startEdit(row)}>تعديل</Button>
                  <Button
                    size="sm"
                    variant={row.compare_at_price_egp && row.compare_at_price_egp > row.price_egp ? 'danger' : 'outline'}
                    onClick={() => {
                      const hasDiscount = Boolean(
                        (row.compare_at_price_egp && row.compare_at_price_egp > row.price_egp) || row.discount_label_ar,
                      )
                      if (hasDiscount) {
                        saveCourse.mutate({
                          id: row.id,
                          department_id: row.department_id,
                          title_ar: row.title_ar,
                          compare_at_price_egp: null,
                          discount_label_ar: '',
                        })
                      } else {
                        const suggestedBefore = row.price_egp > 0 ? Math.round(row.price_egp * 1.4) : null
                        saveCourse.mutate({
                          id: row.id,
                          department_id: row.department_id,
                          title_ar: row.title_ar,
                          compare_at_price_egp: suggestedBefore,
                          discount_label_ar: row.price_egp > 0 ? 'عرض خاص' : 'مجاناً لفترة محدودة',
                        })
                      }
                    }}
                  >
                    {(row.compare_at_price_egp && row.compare_at_price_egp > row.price_egp) || row.discount_label_ar
                      ? 'إلغاء التخفيض'
                      : 'تفعيل التخفيض'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      saveCourse.mutate({
                        id: row.id,
                        department_id: row.department_id,
                        title_ar: row.title_ar,
                        is_published: !row.is_published,
                      })
                    }
                  >
                    {row.is_published ? 'حجب' : 'نشر'}
                  </Button>
                  {isAdmin && (
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => {
                        if (window.confirm(`هل تريد حذف دورة "${row.title_ar}" نهائياً؟`)) {
                          deleteCourse.mutate(row.id)
                        }
                      }}
                    >
                      حذف
                    </Button>
                  )}
                </div>
              ),
            },
          ]}
        />
      )}
      </CollapsibleSection>

      {lessonsCourse && (
        <CourseLessonsManagerModal course={lessonsCourse} onClose={() => setLessonsCourse(null)} />
      )}
    </div>
  )
}

function CourseLessonsManagerModal({
  course,
  onClose,
}: {
  course: CourseWithDepartment
  onClose: () => void
}) {
  const { data: lessons = [] } = useCourseLessons(course.id)
  const createLesson = useCreateLesson()
  const deleteLesson = useDeleteLesson()
  const [titleAr, setTitleAr] = useState('')
  const [lessonType, setLessonType] = useState<LessonType>('playlist')
  const [contentUrl, setContentUrl] = useState('')
  const [isFreePreview, setIsFreePreview] = useState(true)

  async function handleAdd(e: FormEvent) {
    e.preventDefault()
    if (!titleAr.trim() || !contentUrl.trim()) return
    await createLesson.mutateAsync({
      courseId: course.id,
      titleAr,
      lessonType,
      contentUrl,
      isFreePreview,
      sortOrder: lessons.length + 1,
    })
    setTitleAr('')
    setContentUrl('')
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto space-y-4 rounded-3xl border border-navy-200 bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-navy-950">دروس ومحتوى الدورة</h3>
            <p className="text-xs text-navy-500">
              {course.title_ar} — أضف روابط يوتيوب (Unlisted) أو بلاي ليست أو كتب PDF من Google Drive بدون استهلاك مساحة الموقع.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-2.5 py-1 text-xs font-bold text-navy-500 hover:bg-navy-100"
          >
            إغلاق ✕
          </button>
        </div>

        <form onSubmit={handleAdd} className="space-y-3 rounded-2xl border border-navy-100 bg-navy-50/40 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="عنوان الدرس / البلاي ليست / الكتاب" required value={titleAr} onChange={(e) => setTitleAr(e.target.value)} />
            <Select
              label="نوع المحتوى"
              value={lessonType}
              onChange={(e) => setLessonType(e.target.value as LessonType)}
              options={Object.entries(lessonTypeLabels).map(([value, label]) => ({ value, label }))}
            />
          </div>
          <Input
            label="الرابط (YouTube / Playlist / Google Drive)"
            required
            dir="ltr"
            placeholder="https://www.youtube.com/playlist?list=... أو رابط Google Drive"
            value={contentUrl}
            onChange={(e) => setContentUrl(e.target.value)}
          />
          <Checkbox
            label="محتوى مجاني (متاح للدراسة مجاناً حتى لو الشهادة بفلوس)"
            checked={isFreePreview}
            onChange={(e) => setIsFreePreview(e.target.checked)}
          />
          <Button type="submit" size="sm" variant="gold" loading={createLesson.isPending}>
            + إضافة الدرس
          </Button>
        </form>

        <div className="space-y-2">
          {lessons.length === 0 ? (
            <p className="text-center text-xs text-navy-500 py-4">لا توجد دروس مضافة لهذه الدورة بعد.</p>
          ) : (
            lessons.map((l, idx) => (
              <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy-100 bg-white p-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-navy-900">
                    {idx + 1}. {l.title_ar}
                  </p>
                  <p className="text-[11px] text-navy-500">
                    {lessonTypeLabels[l.lesson_type]} {l.is_free_preview ? '• مجاني ✓' : '• للمشتركين فقط'}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => deleteLesson.mutate({ id: l.id, courseId: course.id })}
                >
                  حذف
                </Button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
