import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Pill } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { useAuth } from '@/features/auth/useAuth'
import { useCourse } from '@/features/courses/useCourses'
import { useMyEnrollments, useRequestEnrollment } from '@/features/enrollments/useEnrollments'
import { publicMediaUrl } from '@/lib/storage'
import { formatEgp, getErrorMessage } from '@/lib/utils'

export function CourseDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { data: course, isLoading } = useCourse(id)
  const { data: myEnrollments = [] } = useMyEnrollments(user?.id)
  const requestEnrollment = useRequestEnrollment()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  if (isLoading) return <p className="text-sm text-navy-500">جاري تحميل بيانات الدورة...</p>
  if (!course) return <EmptyState title="الدورة غير موجودة" />

  const existing = myEnrollments.find((e) => e.course_id === course.id && e.status !== 'cancelled')
  const cover = publicMediaUrl(course.cover_path)

  async function handleEnroll() {
    if (!user) {
      navigate('/signin')
      return
    }
    if (!course) return
    setMessage('')
    setError('')
    try {
      await requestEnrollment.mutateAsync({ studentId: user.id, courseId: course.id })
      setMessage('تم إرسال طلب التسجيل بنجاح. يمكنك متابعة الحالة من صفحة دوراتي.')
    } catch (err) {
      setError(getErrorMessage(err, 'تعذر إرسال طلب التسجيل'))
    }
  }

  return (
    <Card className="space-y-5">
      {cover && <img src={cover} alt={course.title_ar} className="max-h-72 w-full rounded-2xl object-cover" />}

      <div className="space-y-2">
        <Pill tone="neutral">{course.departments?.name_ar}</Pill>
        <h1 className="text-2xl font-bold text-navy-950">{course.title_ar}</h1>
        {course.title_en && (
          <p className="text-sm text-navy-400" dir="ltr">
            {course.title_en}
          </p>
        )}
      </div>

      <p className="text-sm leading-relaxed text-navy-700 sm:text-base">{course.description_ar}</p>

      <div className="grid gap-3 rounded-xl bg-navy-50/70 p-4 sm:grid-cols-2">
        <div>
          <p className="text-xs text-navy-500">السعر</p>
          <p className="text-base font-bold text-navy-950">{formatEgp(course.price_egp)}</p>
        </div>
        <div>
          <p className="text-xs text-navy-500">المدة</p>
          <p className="text-base font-semibold text-navy-950">{course.duration_text || '—'}</p>
        </div>
      </div>

      {message && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{message}</p>}
      {error && <p className="text-sm text-rose-600">{error}</p>}

      <div className="flex flex-wrap gap-3">
        {existing ? (
          <ButtonLink to="/student/courses" variant="primary">
            عرض حالة التسجيل في دوراتي
          </ButtonLink>
        ) : (
          <Button onClick={handleEnroll} loading={requestEnrollment.isPending}>
            طلب التسجيل في الدورة
          </Button>
        )}
        <ButtonLink to="/courses" variant="outline">
          العودة للدورات
        </ButtonLink>
      </div>
    </Card>
  )
}
