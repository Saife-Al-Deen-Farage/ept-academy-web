import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ArrowRight, BookOpen, ChevronLeft, GraduationCap, Laptop, Layers, Play, Tag } from 'lucide-react'
import { Pill } from '@/components/ui/Badge'
import { Button, ButtonLink } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { InteractiveCard } from '@/components/ui/Motion'
import { useCourses, useDepartments } from '@/features/courses/useCourses'
import { INTENSIVE_COURSE_ID, openIntensiveReelModal } from '@/lib/promoReel'
import { publicMediaUrl } from '@/lib/storage'
import { formatEgp } from '@/lib/utils'

export function CoursesPage() {
  const [searchParams] = useSearchParams()
  const { data: departments = [], isLoading: loadingDepts } = useDepartments(false)
  const { data: courses = [], isLoading: loadingCourses } = useCourses(false)

  const [selectedDeptId, setSelectedDeptId] = useState<string | null>(null)
  const [selectedTrack, setSelectedTrack] = useState<string | null>(null)
  const [selectedGrade, setSelectedGrade] = useState<string | null>(null)
  const [onlyDiscounts, setOnlyDiscounts] = useState(false)

  useEffect(() => {
    const deptSlug = searchParams.get('dept')
    if (deptSlug && departments.length > 0) {
      const match = departments.find((d) => d.slug === deptSlug)
      if (match) {
        setSelectedDeptId(match.id)
        setSelectedTrack(null)
        setSelectedGrade(null)
      }
    }
  }, [searchParams, departments])

  const activeDept = departments.find((d) => d.id === selectedDeptId) ?? null

  const deptCourses = useMemo(
    () => (selectedDeptId ? courses.filter((c) => c.department_id === selectedDeptId) : []),
    [courses, selectedDeptId],
  )

  const tracks = useMemo(() => {
    const map = new Map<string, number>()
    for (const c of deptCourses) {
      const t = c.track_ar?.trim() || 'الدورات المتاحة'
      map.set(t, (map.get(t) ?? 0) + 1)
    }
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }))
  }, [deptCourses])

  const hasSubTracks = tracks.length > 1 || (tracks.length === 1 && tracks[0].name !== 'الدورات المتاحة')

  const trackCourses = useMemo(() => {
    if (!hasSubTracks) return deptCourses
    if (!selectedTrack) return []
    return deptCourses.filter((c) => (c.track_ar?.trim() || 'الدورات المتاحة') === selectedTrack)
  }, [deptCourses, hasSubTracks, selectedTrack])

  const grades = useMemo(() => {
    const map = new Map<string, number>()
    for (const c of trackCourses) {
      const g = c.grade_tag?.trim()
      if (g) map.set(g, (map.get(g) ?? 0) + 1)
    }
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }))
  }, [trackCourses])

  const hasGrades = grades.length > 0

  const finalCourses = useMemo(() => {
    if (!selectedDeptId) return []
    if (hasSubTracks && !selectedTrack) return []
    if (hasGrades && !selectedGrade) return []
    if (hasGrades && selectedGrade) {
      return trackCourses.filter((c) => c.grade_tag?.trim() === selectedGrade)
    }
    return trackCourses
  }, [selectedDeptId, hasSubTracks, selectedTrack, hasGrades, selectedGrade, trackCourses])

  const isLoading = loadingDepts || loadingCourses

  return (
    <div className="space-y-6">
      {/* Header + Breadcrumb Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">الأقسام والدورات التدريبية</h1>
          <p className="text-xs text-navy-500">
            اختر القسم والمسار المناسب لعرض الدورات والمناهج الخاصة بك.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={onlyDiscounts ? 'gold' : 'outline'}
            onClick={() => {
              setOnlyDiscounts((v) => !v)
              setSelectedDeptId(null)
              setSelectedTrack(null)
              setSelectedGrade(null)
            }}
          >
            <Tag className="h-3.5 w-3.5" />
            {onlyDiscounts ? 'عرض كل الأقسام' : 'التخفيضات والعروض'}
          </Button>
          {selectedDeptId && (
            <>
              {selectedGrade && (
              <Button size="sm" variant="outline" onClick={() => setSelectedGrade(null)}>
                <ArrowRight className="h-3.5 w-3.5" />
                تغيير الصف
              </Button>
            )}
            {selectedTrack && hasSubTracks && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSelectedTrack(null)
                  setSelectedGrade(null)
                }}
              >
                <ArrowRight className="h-3.5 w-3.5" />
                العودة لمسارات {activeDept?.name_ar}
              </Button>
            )}
            <Button
              size="sm"
              variant="gold"
              onClick={() => {
                setSelectedDeptId(null)
                setSelectedTrack(null)
                setSelectedGrade(null)
              }}
            >
              <ArrowRight className="h-3.5 w-3.5" />
              الأقسام الرئيسية
            </Button>
            </>
          )}
        </div>
      </div>

      {/* Breadcrumb Bar */}
      {selectedDeptId && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-navy-100 bg-navy-50/60 px-4 py-2.5 text-xs font-semibold text-navy-700">
          <button
            type="button"
            onClick={() => {
              setSelectedDeptId(null)
              setSelectedTrack(null)
              setSelectedGrade(null)
            }}
            className="hover:text-gold-600"
          >
            الأقسام
          </button>
          <ChevronLeft className="h-3.5 w-3.5" />
          <button
            type="button"
            onClick={() => {
              setSelectedTrack(null)
              setSelectedGrade(null)
            }}
            className={!selectedTrack ? 'font-bold text-navy-950' : 'hover:text-gold-600'}
          >
            {activeDept?.name_ar}
          </button>
          {selectedTrack && (
            <>
              <ChevronLeft className="h-3.5 w-3.5" />
              <button
                type="button"
                onClick={() => setSelectedGrade(null)}
                className={!selectedGrade ? 'font-bold text-navy-950' : 'hover:text-gold-600'}
              >
                {selectedTrack}
              </button>
            </>
          )}
          {selectedGrade && (
            <>
              <ChevronLeft className="h-3.5 w-3.5" />
              <span className="font-bold text-gold-600">{selectedGrade}</span>
            </>
          )}
        </div>
      )}

      {isLoading ? (
        <p className="text-sm text-navy-500">جاري تحميل الأقسام والدورات...</p>
      ) : !selectedDeptId && !onlyDiscounts ? (
        /* Step 1: Choose Main Department (Nothing opens automatically!) */
        departments.length === 0 ? (
          <EmptyState title="لا توجد أقسام متاحة حالياً" />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {departments.map((dept) => {
              const count = courses.filter((c) => c.department_id === dept.id).length
              const isTech = dept.slug === 'technology' || dept.name_ar.includes('تكنولوجيا')
              return (
                <button
                  key={dept.id}
                  type="button"
                  onClick={() => {
                    setSelectedDeptId(dept.id)
                    setSelectedTrack(null)
                    setSelectedGrade(null)
                  }}
                  className="group relative flex flex-col justify-between gap-5 overflow-hidden rounded-3xl border border-navy-200 bg-white p-6 text-right shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-gold-400 hover:shadow-[0_18px_40px_-14px_rgba(246,188,51,0.4)]"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy-900 text-gold-400 transition-transform group-hover:scale-110">
                      {isTech ? <Laptop className="h-6 w-6" /> : <BookOpen className="h-6 w-6" />}
                    </div>
                    <Pill tone="gold">{count} دورات متاحة</Pill>
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-xl font-bold text-navy-950">{dept.name_ar}</h2>
                    <p className="text-xs text-navy-500" dir="ltr">
                      {dept.name_en}
                    </p>
                  </div>
                  <div className="flex items-center justify-between border-t border-navy-100 pt-3 text-xs font-bold text-gold-600">
                    <span>اضغط لاختيار المسار وعرض الدورات</span>
                    <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
                  </div>
                </button>
              )
            })}
          </div>
        )
      ) : !onlyDiscounts && hasSubTracks && !selectedTrack ? (
        /* Step 2: Choose Sub-Track inside Department */
        tracks.length === 0 ? (
          <EmptyState title="لا توجد مسارات أو دورات في هذا القسم حالياً" />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tracks.map((tr) => (
              <button
                key={tr.name}
                type="button"
                onClick={() => {
                  setSelectedTrack(tr.name)
                  setSelectedGrade(null)
                }}
                className="group flex flex-col justify-between gap-4 rounded-2xl border border-navy-200 bg-white p-5 text-right shadow-xs transition-all hover:-translate-y-1 hover:border-gold-400 hover:shadow-md"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="rounded-xl bg-navy-900 p-2.5 text-gold-400">
                    <Layers className="h-5 w-5" />
                  </div>
                  <Pill tone="neutral">{tr.count} دورة</Pill>
                </div>
                <h3 className="text-base font-bold text-navy-950">{tr.name}</h3>
                <div className="flex items-center justify-between border-t border-navy-100 pt-2.5 text-xs font-bold text-gold-600">
                  <span>اضغط لفتح المسار</span>
                  <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
                </div>
              </button>
            ))}
          </div>
        )
      ) : !onlyDiscounts && hasGrades && !selectedGrade ? (
        /* Step 3: Choose Grade inside Track (e.g. QUREO 1st / 2nd Secondary) */
        <div className="grid gap-4 sm:grid-cols-2">
          {grades.map((gr) => (
            <button
              key={gr.name}
              type="button"
              onClick={() => setSelectedGrade(gr.name)}
              className="group flex flex-col justify-between gap-4 rounded-2xl border border-gold-300 bg-white p-6 text-right shadow-xs transition-all hover:-translate-y-1 hover:border-gold-500 hover:shadow-md"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="rounded-xl bg-navy-900 p-2.5 text-gold-400">
                  <GraduationCap className="h-5 w-5" />
                </div>
                <Pill tone="gold">{gr.count} منهج متاح</Pill>
              </div>
              <h3 className="text-lg font-bold text-navy-950">{gr.name}</h3>
              <div className="flex items-center justify-between border-t border-navy-100 pt-2.5 text-xs font-bold text-gold-600">
                <span>اضغط لعرض المنهج والتفاصيل</span>
                <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
              </div>
            </button>
          ))}
        </div>
      ) : (onlyDiscounts
          ? courses.filter(
              (c) =>
                Boolean(c.discount_label_ar) ||
                Boolean(c.compare_at_price_egp && c.compare_at_price_egp > c.price_egp),
            )
          : finalCourses
        ).length === 0 ? (
        <EmptyState title="لا توجد دورات في هذا المسار حالياً" />
      ) : (
        /* Step 4: Reveal Chosen Courses */
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(onlyDiscounts
            ? courses.filter(
                (c) =>
                  Boolean(c.discount_label_ar) ||
                  Boolean(c.compare_at_price_egp && c.compare_at_price_egp > c.price_egp),
              )
            : finalCourses
          ).map((course) => {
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
              <InteractiveCard key={course.id} className="flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  {cover && (
                    <img src={cover} alt={course.title_ar} className="max-h-56 w-full rounded-xl bg-navy-950/5 object-contain" />
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    <Pill tone="neutral">{course.departments?.name_ar}</Pill>
                    {course.grade_tag && <Pill tone="gold">{course.grade_tag}</Pill>}
                    {hasDiscount && (
                      <Pill tone="rejected">{course.discount_label_ar || `خصم ${pct}%`}</Pill>
                    )}
                  </div>
                  <h2 className="text-base font-bold text-navy-950">{course.title_ar}</h2>
                  {course.title_en && (
                    <p className="text-xs text-navy-400" dir="ltr">
                      {course.title_en}
                    </p>
                  )}
                  <p className="whitespace-pre-line text-sm leading-relaxed text-navy-600">{course.description_ar}</p>
                </div>
                <div className="flex items-center justify-between border-t border-navy-50 pt-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-navy-900">{formatEgp(course.price_egp)}</p>
                      {course.compare_at_price_egp && course.compare_at_price_egp > course.price_egp && (
                        <span className="text-xs text-navy-400 line-through">
                          {formatEgp(course.compare_at_price_egp)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-navy-400">{course.duration_text}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {course.id === INTENSIVE_COURSE_ID && (
                      <Button
                        size="sm"
                        variant="gold"
                        onClick={openIntensiveReelModal}
                        title="مشاهدة فيديو إعلان المبادرة"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        فيديو الإعلان
                      </Button>
                    )}
                    <ButtonLink to={`/courses/${course.id}`} size="sm" variant="primary">
                      عرض الدورة
                    </ButtonLink>
                  </div>
                </div>
              </InteractiveCard>
            )
          })}
        </div>
      )}
    </div>
  )
}
