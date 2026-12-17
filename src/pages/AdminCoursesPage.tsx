import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, FolderKanban, Trash2 } from 'lucide-react'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { Checkbox, FileInput, Input, Select, Textarea } from '@/components/ui/Input'
import { Table } from '@/components/ui/Table'
import { useAuth } from '@/features/auth/useAuth'
import {
  useCourses,
  useDeleteCourse,
  useDeleteDepartment,
  useDepartments,
  useSaveCourse,
  useSaveDepartment,
  type CourseWithDepartment,
} from '@/features/courses/useCourses'
import { publicMediaUrl, uploadPublicMedia } from '@/lib/storage'
import { formatEgp } from '@/lib/utils'

export function AdminCoursesPage() {
  const { isAdmin } = useAuth()
  const { data: courses = [], isLoading } = useCourses(true)
  const { data: departments = [] } = useDepartments(true)
  const saveCourse = useSaveCourse()
  const deleteCourse = useDeleteCourse()
  const saveDept = useSaveDepartment()
  const deleteDept = useDeleteDepartment()

  // Department management state
  const [newDeptNameAr, setNewDeptNameAr] = useState('')
  const [newDeptNameEn, setNewDeptNameEn] = useState('')
  const [newDeptSlug, setNewDeptSlug] = useState('')
  const [deptNameEdits, setDeptNameEdits] = useState<Record<string, string>>({})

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
  const [durationText, setDurationText] = useState('')
  const [isPublished, setIsPublished] = useState(true)
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [existingCover, setExistingCover] = useState<string | null>(null)

  function startEdit(course: CourseWithDepartment) {
    setEditingId(course.id)
    setDepartmentId(course.department_id)
    setTrackAr(course.track_ar ?? '')
    setGradeTag(course.grade_tag ?? '')
    setTitleAr(course.title_ar)
    setTitleEn(course.title_en ?? '')
    setDescriptionAr(course.description_ar)
    setPriceEgp(String(course.price_egp))
    setDurationText(course.duration_text)
    setIsPublished(course.is_published)
    setExistingCover(course.cover_path)
    setCoverFile(null)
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
    setDurationText('')
    setIsPublished(true)
    setExistingCover(null)
    setCoverFile(null)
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
    const coverPath = coverFile ? await uploadPublicMedia(coverFile, 'courses') : existingCover

    await saveCourse.mutateAsync({
      id: editingId,
      department_id: dept,
      track_ar: trackAr.trim(),
      grade_tag: gradeTag.trim(),
      title_ar: titleAr.trim(),
      title_en: titleEn.trim() || null,
      description_ar: descriptionAr.trim(),
      price_egp: Number(priceEgp) || 0,
      duration_text: durationText.trim(),
      cover_path: coverPath,
      is_published: isPublished,
    })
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
            <Input label="السعر (ج.م)" type="number" min="0" step="0.01" required value={priceEgp} onChange={(e) => setPriceEgp(e.target.value)} dir="ltr" />
            <Input label="المدة" value={durationText} onChange={(e) => setDurationText(e.target.value)} />
          </div>

          <Textarea label="الوصف" rows={2} value={descriptionAr} onChange={(e) => setDescriptionAr(e.target.value)} />

          <FileInput
            label="صورة غلاف الدورة (اختياري)"
            currentUrl={publicMediaUrl(existingCover)}
            file={coverFile}
            onChange={setCoverFile}
          />

          <Checkbox label="منشورة للطلاب (غير محجوبة)" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />

          <div className="flex gap-2">
            <Button type="submit" loading={saveCourse.isPending}>
              {editingId ? 'حفظ التعديلات' : 'إضافة الدورة'}
            </Button>
            {editingId && <Button variant="outline" onClick={resetForm}>إلغاء</Button>}
          </div>
        </form>
      </CollapsibleSection>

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
            { key: 'price', header: 'السعر', render: (row) => formatEgp(row.price_egp) },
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
                  <Button size="sm" variant="outline" onClick={() => startEdit(row)}>تعديل</Button>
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
    </div>
  )
}
