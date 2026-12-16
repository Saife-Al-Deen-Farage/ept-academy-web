import { useState, type FormEvent } from 'react'
import { motion } from 'framer-motion'
import { CalendarDays, Clock, MapPin, Sparkles } from 'lucide-react'
import { Pill, StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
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
import { formatTime12Ar } from '@/lib/utils'

/** Egyptian academic week order: Saturday (6) -> Friday (5). */
const weekOrder = [6, 0, 1, 2, 3, 4, 5]

export function ScheduleBoard({ enrolledOnly = false }: { enrolledOnly?: boolean }) {
  const { user, isAdmin } = useAuth()
  const { data: schedules = [], isLoading } = useSchedules()
  const { data: exceptions = [] } = useScheduleExceptions()
  const { data: enrollments = [] } = useMyEnrollments(user?.id)
  const createException = useCreateScheduleException()

  const [showAllGeneral, setShowAllGeneral] = useState(!enrolledOnly)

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

  const visibleSchedules = showAllGeneral
    ? schedules
    : schedules.filter((s) => myCourseIds.has(s.course_id))

  if (isLoading) return <p className="text-sm text-navy-500">جاري تحميل الجدول...</p>

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-5 w-5 text-navy-700" />
          <h2 className="text-xl font-bold text-navy-900">
            {showAllGeneral ? 'جدول مواعيد الحصص الأسبوعي' : 'جدول حصص دوراتي المشترك بها'}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {enrolledOnly && (
            <Button type="button" size="sm" variant="outline" onClick={() => setShowAllGeneral((v) => !v)}>
              {showAllGeneral ? 'عرض دوراتي فقط' : 'عرض الجدول العام للأكاديمية'}
            </Button>
          )}
          <Pill tone="gold">
            <Sparkles className="h-3.5 w-3.5" />
            المربعات المنوّرة بالذهبي هي حصصك الخاصة
          </Pill>
        </div>
      </div>

      {savedMsg && <p className="rounded-xl bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">{savedMsg}</p>}

      {visibleSchedules.length === 0 ? (
        <EmptyState
          title={
            showAllGeneral
              ? 'لم يتم نشر جدول المواعيد بعد'
              : 'لا توجد حصص مجدولة لدوراتك المشترك بها حالياً'
          }
        />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-navy-200 bg-white shadow-lift">
          <div className="divide-y divide-navy-100">
            {weekOrder.map((dayIdx, rowOrder) => {
              const dayItems = visibleSchedules.filter((s) => s.day_of_week === dayIdx)
              return (
                <motion.div
                  key={dayIdx}
                  initial={{ opacity: 0, x: -12 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{ duration: 0.3, delay: rowOrder * 0.04 }}
                  className="grid sm:grid-cols-[120px_1fr]"
                >
                  {/* Day column */}
                  <div className="flex items-center justify-between bg-navy-900 px-4 py-3 text-white sm:justify-center sm:py-5">
                    <span className="text-sm font-bold sm:text-base">{dayNamesAr[dayIdx]}</span>
                    <span className="text-[11px] text-gold-300 sm:hidden">
                      {dayItems.length > 0 ? `${dayItems.length} حصة` : 'راحة'}
                    </span>
                  </div>

                  {/* Slots row */}
                  <div className="flex flex-wrap items-stretch gap-3 bg-paper/60 p-3 sm:p-4">
                    {dayItems.length === 0 ? (
                      <span className="self-center text-xs text-navy-400">لا توجد حصص مجدولة</span>
                    ) : (
                      dayItems.map((s) => {
                        const isMineStudent = myCourseIds.has(s.course_id)
                        const isMineInstructor = Boolean(user && s.instructor_id === user.id)
                        const isMine = isMineStudent || isMineInstructor
                        const canPostpone = isAdmin || isMineInstructor
                        const latestExc = exceptions.find((ex) => ex.schedule_id === s.id)
                        const icon = publicMediaUrl(s.icon_path)

                        return (
                          <motion.div
                            key={s.id}
                            whileHover={{ y: -3, scale: 1.01 }}
                            transition={{ duration: 0.18 }}
                            className={`flex min-w-[230px] flex-1 flex-col justify-between gap-2.5 rounded-2xl border p-3.5 transition-shadow sm:max-w-[340px] ${
                              isMine
                                ? 'border-2 border-gold-400 bg-gradient-to-br from-gold-50 via-white to-gold-100/60 shadow-soft ring-2 ring-gold-300/30'
                                : 'border-navy-100 bg-white hover:border-navy-300 hover:shadow-soft'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                {icon && (
                                  <img
                                    src={icon}
                                    alt=""
                                    className="h-10 w-10 shrink-0 rounded-xl object-cover ring-1 ring-navy-100"
                                  />
                                )}
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-navy-950 truncate">
                                    {s.courses?.title_ar ?? 'دورة'}
                                  </p>
                                  <p className="flex items-center gap-1 text-[11px] text-navy-500 truncate">
                                    <MapPin className="h-3 w-3 shrink-0" />
                                    {s.room_name}
                                  </p>
                                </div>
                              </div>
                              {isMine && (
                                <Pill tone="gold" className="shrink-0">
                                  {isMineInstructor ? 'حصتك' : 'موعدك'}
                                </Pill>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-navy-50 pt-2 text-xs">
                              <span className="inline-flex items-center gap-1 rounded-lg bg-navy-900 px-2 py-0.5 font-bold text-gold-300 tabular-nums">
                                <Clock className="h-3 w-3" />
                                {formatTime12Ar(s.start_time)} – {formatTime12Ar(s.end_time)}
                              </span>
                              {s.profiles?.full_name && (
                                <span className="text-[11px] font-medium text-navy-600">
                                  أ/ {s.profiles.full_name}
                                </span>
                              )}
                            </div>

                            {latestExc && (
                              <div className="rounded-xl bg-amber-50 p-2 text-[11px] text-amber-900 space-y-0.5">
                                <div className="flex items-center justify-between">
                                  <StatusBadge
                                    status={latestExc.status === 'cancelled' ? 'rejected' : 'pending'}
                                    label={latestExc.status === 'cancelled' ? 'ملغاة' : 'مؤجلة'}
                                  />
                                  <span>{latestExc.session_date}</span>
                                </div>
                                {latestExc.new_date && (
                                  <p>
                                    الجديد: {latestExc.new_date}{' '}
                                    {latestExc.new_start_time ? formatTime12Ar(latestExc.new_start_time) : ''}
                                  </p>
                                )}
                              </div>
                            )}

                            {canPostpone && editingId !== s.id && (
                              <button
                                type="button"
                                onClick={() => setEditingId(s.id)}
                                className="self-start text-[11px] font-semibold text-navy-700 underline hover:text-navy-950"
                              >
                                تأجيل أو إلغاء موعد
                              </button>
                            )}

                            {canPostpone && editingId === s.id && (
                              <form onSubmit={handleSaveException} className="space-y-2 rounded-xl bg-navy-50 p-2.5">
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
                                  <div className="grid grid-cols-2 gap-2">
                                    <Input
                                      label="التاريخ الجديد"
                                      type="date"
                                      value={newDate}
                                      onChange={(e) => setNewDate(e.target.value)}
                                      dir="ltr"
                                    />
                                    <Input
                                      label="الساعة"
                                      type="time"
                                      value={newTime}
                                      onChange={(e) => setNewTime(e.target.value)}
                                      dir="ltr"
                                    />
                                  </div>
                                )}
                                <Input label="السبب" value={reason} onChange={(e) => setReason(e.target.value)} />
                                <div className="flex gap-1.5">
                                  <Button type="submit" size="sm" variant="gold" loading={createException.isPending}>
                                    حفظ وإشعار
                                  </Button>
                                  <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                                    إلغاء
                                  </Button>
                                </div>
                              </form>
                            )}
                          </motion.div>
                        )
                      })
                    )}
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
