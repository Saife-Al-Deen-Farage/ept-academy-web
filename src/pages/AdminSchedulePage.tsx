import { useState, type FormEvent } from 'react'
import { AlertTriangle, Calendar } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { EmptyState } from '@/components/ui/EmptyState'
import { FileInput, Input, Select } from '@/components/ui/Input'
import { Table } from '@/components/ui/Table'
import { useCourses } from '@/features/courses/useCourses'
import { useAllProfiles } from '@/features/profile/useProfile'
import {
  dayNamesAr,
  useDeleteSchedule,
  useSaveSchedule,
  useSchedules,
  type ScheduleWithDetails,
} from '@/features/schedule/useSchedule'
import { publicMediaUrl, uploadPublicMedia } from '@/lib/storage'
import { formatTime12Ar, getErrorMessage } from '@/lib/utils'

export function AdminSchedulePage() {
  const { data: schedules = [] } = useSchedules()
  const { data: courses = [] } = useCourses(true)
  const { data: profiles = [] } = useAllProfiles()
  const saveSchedule = useSaveSchedule()
  const deleteSchedule = useDeleteSchedule()

  const [courseId, setCourseId] = useState('')
  const [instructorId, setInstructorId] = useState('')
  const [roomName, setRoomName] = useState('معمل التكنولوجيا')
  const [dayOfWeek, setDayOfWeek] = useState('6')
  const [startTime, setStartTime] = useState('16:00')
  const [endTime, setEndTime] = useState('18:00')
  const [iconFile, setIconFile] = useState<File | null>(null)
  const [err, setErr] = useState('')

  const staff = profiles.filter((p) => p.role === 'instructor' || p.role === 'admin')

  // Instant UI conflict preview before clicking save
  const liveConflict = schedules.find(
    (s) =>
      s.is_active &&
      s.day_of_week === Number(dayOfWeek) &&
      startTime < s.end_time.slice(0, 5) &&
      endTime > s.start_time.slice(0, 5) &&
      (s.room_name.trim().toLowerCase() === roomName.trim().toLowerCase() ||
        (instructorId && s.instructor_id === instructorId))
  )

  async function handleSave(e: FormEvent) {
    e.preventDefault()
    const targetCourse = courseId || courses[0]?.id
    if (!targetCourse) return
    if (startTime >= endTime) {
      setErr('وقت نهاية المحاضرة يجب أن يكون بعد وقت البداية.')
      return
    }
    setErr('')
    try {
      const iconPath = iconFile ? await uploadPublicMedia(iconFile, 'schedules') : null
      await saveSchedule.mutateAsync({
        course_id: targetCourse,
        instructor_id: instructorId || null,
        room_name: roomName.trim(),
        day_of_week: Number(dayOfWeek),
        start_time: startTime,
        end_time: endTime,
        icon_path: iconPath,
      })
      setIconFile(null)
    } catch (error) {
      setErr(getErrorMessage(error, 'تعذر إضافة الموعد'))
    }
  }

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-navy-900">إدارة جدول الأكاديمية (مع كشف التعارض)</h1>

      <CollapsibleSection
        title="إضافة حصة للجدول"
        subtitle="اضغط هنا لفتح نموذج إضافة حصة أسبوعية جديدة مع كشف التعارض"
        defaultOpen={false}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label="الدورة"
              value={courseId || courses[0]?.id || ''}
              onChange={(e) => setCourseId(e.target.value)}
              options={courses.map((c) => ({ value: c.id, label: c.title_ar }))}
            />
            <Select
              label="المدرب"
              placeholder="بدون تحديد"
              value={instructorId}
              onChange={(e) => setInstructorId(e.target.value)}
              options={staff.map((p) => ({ value: p.id, label: p.full_name || p.id }))}
            />
            <Input label="القاعة / المعمل" required value={roomName} onChange={(e) => setRoomName(e.target.value)} />
            <Select
              label="اليوم"
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(e.target.value)}
              options={dayNamesAr.map((name, idx) => ({ value: String(idx), label: name }))}
            />
            <Input label="من الساعة" type="time" required value={startTime} onChange={(e) => setStartTime(e.target.value)} dir="ltr" />
            <Input label="إلى الساعة" type="time" required value={endTime} onChange={(e) => setEndTime(e.target.value)} dir="ltr" />
          </div>

          <FileInput
            label="صورة تدل على المادة (مثل: Scratch، Python، إنجليزي — اختياري)"
            shape="square"
            file={iconFile}
            onChange={setIconFile}
          />

          {liveConflict && (
            <div className="flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-xs font-bold text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                إنذار تعارض: يتقاطع هذا الموعد مع "{liveConflict.courses?.title_ar}" في {liveConflict.room_name} (
                {formatTime12Ar(liveConflict.start_time)} – {formatTime12Ar(liveConflict.end_time)})
              </span>
            </div>
          )}

          {err && <p className="rounded-xl bg-rose-50 p-3 text-xs font-bold text-rose-700">{err}</p>}

          <Button type="submit" variant="gold" loading={saveSchedule.isPending} disabled={Boolean(liveConflict)}>
            حفظ الموعد في الجدول
          </Button>
        </form>
      </CollapsibleSection>

      <CollapsibleSection
        title="جدول المواعيد الحالي"
        subtitle="عرض أو حذف مواعيد المحاضرات المسجلة"
        badge={`${schedules.length} موعد`}
        icon={<Calendar className="h-5 w-5" />}
        defaultOpen={false}
      >
      {schedules.length === 0 ? (
        <EmptyState title="لا توجد مواعيد في الجدول بعد" />
      ) : (
        <Table<ScheduleWithDetails>
          data={schedules}
          getRowKey={(r) => r.id}
          columns={[
            { key: 'day', header: 'اليوم', render: (r) => dayNamesAr[r.day_of_week] },
            {
              key: 'time',
              header: 'الوقت',
              render: (r) => (
                <span>
                  {formatTime12Ar(r.start_time)} – {formatTime12Ar(r.end_time)}
                </span>
              ),
            },
            {
              key: 'course',
              header: 'الدورة',
              render: (r) => {
                const icon = publicMediaUrl(r.icon_path)
                return (
                  <div className="flex items-center gap-2">
                    {icon && <img src={icon} alt="" className="h-8 w-8 rounded-lg object-cover shrink-0" />}
                    <span>{r.courses?.title_ar ?? '—'}</span>
                  </div>
                )
              },
            },
            { key: 'room', header: 'القاعة', render: (r) => r.room_name },
            { key: 'inst', header: 'المدرب', render: (r) => r.profiles?.full_name ?? '—' },
            {
              key: 'del',
              header: 'حذف',
              render: (r) => <Button size="sm" variant="danger" onClick={() => deleteSchedule.mutate(r.id)}>حذف</Button>,
            },
          ]}
        />
      )}
      </CollapsibleSection>
    </div>
  )
}
