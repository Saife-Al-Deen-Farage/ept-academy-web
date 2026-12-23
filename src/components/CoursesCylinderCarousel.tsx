import { CylinderPanorama } from '@/components/CylinderPanorama'
import { Pill } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import type { CourseWithDepartment } from '@/features/courses/useCourses'
import { publicMediaUrl } from '@/lib/storage'
import { formatEgp } from '@/lib/utils'

interface CoursesCylinderCarouselProps {
  courses: CourseWithDepartment[]
}

export function CoursesCylinderCarousel({ courses }: CoursesCylinderCarouselProps) {
  return (
    <CylinderPanorama
      items={courses}
      getKey={(c) => c.id}
      getLabel={(c) => c.title_ar}
      statusLabel="بانوراما الدورات والورش"
      renderCard={(course) => {
        const cover = publicMediaUrl(course.cover_path)
        const hasDiscount = Boolean(
          (course.compare_at_price_egp && course.compare_at_price_egp > course.price_egp) ||
            course.discount_label_ar,
        )
        const pct =
          course.compare_at_price_egp && course.compare_at_price_egp > course.price_egp
            ? Math.round(((course.compare_at_price_egp - course.price_egp) / course.compare_at_price_egp) * 100)
            : 0

        return (
          <div className="card-surface flex h-full flex-col justify-between gap-3 rounded-2xl border border-navy-100 bg-white p-4 shadow-xl transition-shadow hover:border-gold-400 hover:shadow-2xl">
            <div className="space-y-2 overflow-hidden">
              {cover && (
                <img
                  src={cover}
                  alt={course.title_ar}
                  draggable={false}
                  className="h-40 w-full rounded-xl bg-navy-950/5 object-contain"
                />
              )}
              <div className="flex flex-wrap gap-1.5">
                <Pill tone="neutral">{course.departments?.name_ar}</Pill>
                {hasDiscount && (
                  <Pill tone="rejected">{course.discount_label_ar || `خصم ${pct}%`}</Pill>
                )}
              </div>
              <h3 className="line-clamp-2 text-sm font-bold text-navy-950 sm:text-base">{course.title_ar}</h3>
              <p className="line-clamp-2 text-xs leading-relaxed text-navy-600">{course.description_ar}</p>
            </div>

            <div className="flex items-center justify-between border-t border-navy-100 pt-2.5">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-sm font-bold text-navy-900">{formatEgp(course.price_egp)}</p>
                  {course.compare_at_price_egp && course.compare_at_price_egp > course.price_egp && (
                    <span className="text-[11px] text-navy-400 line-through">
                      {formatEgp(course.compare_at_price_egp)}
                    </span>
                  )}
                </div>
                {course.duration_text && <p className="text-[11px] text-navy-400">{course.duration_text}</p>}
              </div>
              <ButtonLink to={`/courses/${course.id}`} variant="gold" size="sm">
                التفاصيل
              </ButtonLink>
            </div>
          </div>
        )
      }}
    />
  )
}
