import { useState, type FormEvent } from 'react'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { Checkbox, FileInput, Input, Select, Textarea } from '@/components/ui/Input'
import { Table } from '@/components/ui/Table'
import {
  useCourses,
  useDepartments,
  useSaveCourse,
  type CourseWithDepartment,
} from '@/features/courses/useCourses'
import { publicMediaUrl, uploadPublicMedia } from '@/lib/storage'
import { formatEgp } from '@/lib/utils'

export function AdminCoursesPage() {
  const { data: courses = [], isLoading } = useCourses(true)
  const { data: departments = [] } = useDepartments()
  const saveCourse = useSaveCourse()

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | undefined>(undefined)
  const [departmentId, setDepartmentId] = useState('')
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
    setTitleAr('')
    setTitleEn('')
    setDescriptionAr('')
    setPriceEgp('0')
    setDurationText('')
    setIsPublished(true)
    setExistingCover(null)
    setCoverFile(null)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const dept = departmentId || departments[0]?.id
    if (!dept) return
    const coverPath = coverFile ? await uploadPublicMedia(coverFile, 'courses') : existingCover

    await saveCourse.mutateAsync({
      id: editingId,
      department_id: dept,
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
      <h1 className="text-2xl font-bold text-navy-900">إدارة الدورات</h1>

      <CollapsibleSection
        title={editingId ? 'تعديل دورة' : 'إضافة دورة جديدة'}
        subtitle="اضغط هنا لفتح نموذج إضافة أو تعديل الدورة"
        open={formOpen || Boolean(editingId)}
        onToggle={(next) => {
          setFormOpen(next)
          if (!next && editingId) setEditingId(undefined)
        }}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="القسم"
              value={departmentId || departments[0]?.id || ''}
              onChange={(e) => setDepartmentId(e.target.value)}
              options={departments.map((d) => ({ value: d.id, label: d.name_ar }))}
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

          <Checkbox label="منشورة للطلاب" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />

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
            { key: 'price', header: 'السعر', render: (row) => formatEgp(row.price_egp) },
            {
              key: 'status',
              header: 'الحالة',
              render: (row) => (
                <StatusBadge
                  status={row.is_published ? 'approved' : 'cancelled'}
                  label={row.is_published ? 'منشورة' : 'مسودة'}
                />
              ),
            },
            {
              key: 'edit',
              header: 'تعديل',
              render: (row) => <Button size="sm" variant="outline" onClick={() => startEdit(row)}>تعديل</Button>,
            },
          ]}
        />
      )}
    </div>
  )
}
