import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Pill } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { InteractiveCard } from '@/components/ui/Motion'
import { useCourses, useDepartments } from '@/features/courses/useCourses'
import { publicMediaUrl } from '@/lib/storage'
import { formatEgp } from '@/lib/utils'

export function CoursesPage() {
  const [searchParams] = useSearchParams()
  const [selectedDept, setSelectedDept] = useState<string>('all')
  const { data: departments = [] } = useDepartments()
  const { data: courses = [], isLoading } = useCourses(false)

  useEffect(() => {
    const deptSlug = searchParams.get('dept')
    if (deptSlug && departments.length > 0) {
      const match = departments.find((d) => d.slug === deptSlug)
      if (match) setSelectedDept(match.id)
    }
  }, [searchParams, departments])

  const filtered =
    selectedDept === 'all' ? courses : courses.filter((c) => c.department_id === selectedDept)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy-900">جميع الدورات</h1>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={selectedDept === 'all' ? 'primary' : 'outline'}
            onClick={() => setSelectedDept('all')}
          >
            الكل
          </Button>
          {departments.map((dept) => (
            <Button
              key={dept.id}
              size="sm"
              variant={selectedDept === dept.id ? 'primary' : 'outline'}
              onClick={() => setSelectedDept(dept.id)}
            >
              {dept.name_ar}
            </Button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <p className="text-sm text-navy-500">جاري تحميل الدورات...</p>
      ) : filtered.length === 0 ? (
        <EmptyState title="لا توجد دورات في هذا القسم" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((course) => {
            const cover = publicMediaUrl(course.cover_path)
            return (
              <InteractiveCard key={course.id} className="flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  {cover && (
                    <img src={cover} alt={course.title_ar} className="aspect-video w-full rounded-xl object-cover" />
                  )}
                  <Pill tone="neutral">{course.departments?.name_ar}</Pill>
                  <h2 className="text-base font-bold text-navy-950">{course.title_ar}</h2>
                  {course.title_en && (
                    <p className="text-xs text-navy-400" dir="ltr">
                      {course.title_en}
                    </p>
                  )}
                  <p className="text-sm text-navy-600">{course.description_ar}</p>
                </div>
                <div className="flex items-center justify-between border-t border-navy-50 pt-3">
                  <div>
                    <p className="text-sm font-bold text-navy-900">{formatEgp(course.price_egp)}</p>
                    <p className="text-xs text-navy-400">{course.duration_text}</p>
                  </div>
                  <ButtonLink to={`/courses/${course.id}`} size="sm" variant="primary">
                    عرض الدورة
                  </ButtonLink>
                </div>
              </InteractiveCard>
            )
          })}
        </div>
      )}
    </div>
  )
}
