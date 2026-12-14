import { useState, type FormEvent } from 'react'
import { CalendarDays, Clock, MapPin, Sparkles } from 'lucide-react'
import { Pill, StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input, Select } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import { useMyEnrollments } from '@/features/enrollments/useEnrollments'
import {
  dayNamesAr,
  useCreateScheduleException,
  useScheduleExceptions,
  useSchedules,
} from '@/features/schedule/useSchedule'
import { publicMediaUrl } from '@/lib/storage'

export function ScheduleBoard() {
  const { user, isAdmin } = useAuth()
  const { data: schedules = [], isLoading } = useSchedules()
  const { data: exceptions = [] } = useScheduleExceptions()
  const { data: enrollments = [] } = useMyEnrollments(user?.id)
  const createException = useCreateScheduleException()

  const [editingId, setEditingId] = useState<string | null>(null)
  const [sessionDate, setSessionDate] = useState('')
  const [excStatus, setExcStatus] = useState<'rescheduled' | 'cancelled'>('rescheduled')
  const [newDate, setNewDate] = useState('')
  const [newTime, setNewTime] = useState('')
  const [reason, setReason] = useState('')
  const [savedMsg, setSavedMsg] = useState('')

  const myCourseIds = new Set(
    enrollments.filter((e) => e.status === 'approved').map((e) => e.course_id)
  )

  async function handleSaveException(e: FormEvent) {
    e.preventDefault()
    if (!editingId || !sessionDate) return
    await createException.mutateAsync({
      schedule_id: editingId,
      session_date: sessionDate,
      status: excStatus,
      new_date: excStatus === 'rescheduled' && newDate ? newDate : null,
      new_start_time: excStatus === 'rescheduled' && newTime ? newTime : null,
      reason: reason.trim(),
      created_by: user?.id ?? null,
    })
    setEditingId(null)
    setSessionDate('')
    setNewDate('')
    setNewTime('')
    setReason('')
    setSavedMsg('تم تسجيل التحديث وإرسال إشعار تلقائي لجميع طلاب الدورة ✅')
  }

  if (isLoading) return <p className="text-sm text-navy-500">جاري تحميل الجدول...</p>

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-5 w-5 text-navy-700" />
          <h2 className="text-xl font-bold text-navy-900">جدول الأكاديمية وجدولك المخصص</h2>
        </div>
        <Pill tone="gold">
          <Sparkles className="h-3.5 w-3.5" />
          الحصص المنوّرة بالذهبي هي مواعيدك الخاصة
        </Pill>
      </div>

      {savedMsg && <p className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">{savedMsg}</p>}

      {schedules.length === 0 ? (
        <EmptyState title="لم يتم نشر جدول المواعيد بعد" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {schedules.map((s) => {
            const isMineStudent = myCourseIds.has(s.course_id)
            const isMineInstructor = Boolean(user && s.instructor_id === user.id)
            const isMine = isMineStudent || isMineInstructor
            const canPostpone = isAdmin || isMineInstructor
            const latestExc = exceptions.find((ex) => ex.schedule_id === s.id)

            return (
              <Card
                key={s.id}
                className={`space-y-3 transition-all ${
                  isMine
                    ? 'border-2 border-gold-400 bg-gradient-to-l from-gold-50 via-white to-gold-50/40 shadow-lift ring-2 ring-gold-300/40'
                    : 'opacity-85'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Pill tone={isMine ? 'gold' : 'neutral'}>{dayNamesAr[s.day_of_week]}</Pill>
                    {isMine && (
                      <Pill tone="navy">
                        {isMineInstructor ? 'حصتك للتدريس' : 'محاضرتك'}
                      </Pill>
                    )}
                  </div>
                  <span className="flex items-center gap-1 text-xs font-bold text-navy-800" dir="ltr">
                    <Clock className="h-3.5 w-3.5 text-gold-600" />
                    {s.start_time.slice(0, 5)} – {s.end_time.slice(0, 5)}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  {publicMediaUrl(s.icon_path) && (
                    <img
                      src={publicMediaUrl(s.icon_path)!}
                      alt={s.courses?.title_ar ?? ''}
                      className="h-12 w-12 shrink-0 rounded-xl object-cover ring-1 ring-navy-100"
                    />
                  )}
                  <div>
                    <h3 className="text-base font-bold text-navy-950">{s.courses?.title_ar ?? 'دورة'}</h3>
                    <div className="mt-1 flex flex-wrap gap-3 text-xs text-navy-600">
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {s.room_name}
                      </span>
                      {s.profiles?.full_name && <span>المدرب: {s.profiles.full_name}</span>}
                    </div>
                  </div>
                </div>

                {latestExc && (
                  <div className="rounded-xl bg-amber-50 p-2.5 text-xs text-amber-900 space-y-1">
                    <div className="flex items-center justify-between">
                      <StatusBadge
                        status={latestExc.status === 'cancelled' ? 'rejected' : 'pending'}
                        label={latestExc.status === 'cancelled' ? 'حصة ملغاة' : 'حصة مؤجلة'}
                      />
                      <span>تاريخ: {latestExc.session_date}</span>
                    </div>
                    {latestExc.new_date && (
                      <p>
                        الموعد الجديد: {latestExc.new_date}{' '}
                        {latestExc.new_start_time ? `الساعة ${latestExc.new_start_time.slice(0, 5)}` : ''}
                      </p>
                    )}
                    {latestExc.reason && <p>السبب: {latestExc.reason}</p>}
                  </div>
                )}

                {canPostpone && editingId !== s.id && (
                  <Button size="sm" variant="outline" onClick={() => setEditingId(s.id)}>
                    تأجيل أو إلغاء موعد
                  </Button>
                )}

                {canPostpone && editingId === s.id && (
                  <form onSubmit={handleSaveException} className="space-y-3 rounded-xl bg-navy-50/70 p-3">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Input
                        label="تاريخ الحصة"
                        type="date"
                        required
                        value={sessionDate}
                        onChange={(e) => setSessionDate(e.target.value)}
                        dir="ltr"
                      />
                      <Select
                        label="القرار"
                        value={excStatus}
                        onChange={(e) => setExcStatus(e.target.value as 'rescheduled' | 'cancelled')}
                        options={[
                          { value: 'rescheduled', label: 'تأجيل لموعد آخر' },
                          { value: 'cancelled', label: 'إلغاء الحصة' },
                        ]}
                      />
                      {excStatus === 'rescheduled' && (
                        <>
                          <Input
                            label="التاريخ الجديد"
                            type="date"
                            value={newDate}
                            onChange={(e) => setNewDate(e.target.value)}
                            dir="ltr"
                          />
                          <Input
                            label="الساعة الجديدة"
                            type="time"
                            value={newTime}
                            onChange={(e) => setNewTime(e.target.value)}
                            dir="ltr"
                          />
                        </>
                      )}
                    </div>
                    <Input label="السبب / ملاحظة للطلاب" value={reason} onChange={(e) => setReason(e.target.value)} />
                    <div className="flex gap-2">
                      <Button type="submit" size="sm" variant="gold" loading={createException.isPending}>
                        حفظ وإشعار الطلاب
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                        إلغاء
                      </Button>
                    </div>
                  </form>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
