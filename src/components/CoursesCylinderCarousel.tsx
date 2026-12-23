import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, RotateCw } from 'lucide-react'
import { Pill } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/Button'
import type { CourseWithDepartment } from '@/features/courses/useCourses'
import { publicMediaUrl } from '@/lib/storage'
import { formatEgp } from '@/lib/utils'

interface CoursesCylinderCarouselProps {
  courses: CourseWithDepartment[]
}

export function CoursesCylinderCarousel({ courses }: CoursesCylinderCarouselProps) {
  const count = courses.length
  const stepAngle = count > 0 ? 360 / count : 360

  const [angle, setAngle] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [direction, setDirection] = useState<1 | -1>(1) // 1 = slow forward spin, -1 = reverse spin
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1200,
  )

  const targetAngleRef = useRef<number | null>(null)
  const dragStartXRef = useRef<number | null>(null)
  const dragStartAngleRef = useRef(0)

  useEffect(() => {
    const onResize = () => setViewportWidth(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // Dynamic cylinder radius & card width so cards wrap cleanly without overlapping
  const { cardWidth, radius } = useMemo(() => {
    const w = viewportWidth < 640 ? 250 : viewportWidth < 1024 ? 290 : 320
    if (count <= 1) return { cardWidth: w, radius: 0 }
    if (count === 2) return { cardWidth: w, radius: 220 }
    // Circumference = count * (cardWidth + gap) -> r = C / (2 * PI)
    const gap = viewportWidth < 640 ? 26 : 42
    const minRadius = Math.round(((w + gap) * count) / (2 * Math.PI))
    return { cardWidth: w, radius: Math.max(minRadius, viewportWidth < 640 ? 260 : 420) }
  }, [count, viewportWidth])

  // Smooth continuous slow rotation + smooth step interpolation
  useEffect(() => {
    if (count <= 1) return
    let rafId = 0
    let lastTime = performance.now()

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.08)
      lastTime = now

      setAngle((prev) => {
        if (targetAngleRef.current !== null) {
          const diff = targetAngleRef.current - prev
          if (Math.abs(diff) < 0.15) {
            const snapped = targetAngleRef.current
            targetAngleRef.current = null
            return snapped
          }
          return prev + diff * Math.min(1, dt * 8.5)
        }
        if (isPaused) return prev
        // Gentle slow panorama spin: 9 degrees per second
        return prev - direction * dt * 9
      })

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(rafId)
  }, [count, isPaused, direction])

  function stepBy(deltaSteps: number) {
    const base = targetAngleRef.current ?? angle
    targetAngleRef.current = Math.round((base + deltaSteps * stepAngle) / stepAngle) * stepAngle
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    // Ignore drags starting on links/buttons
    if ((e.target as HTMLElement).closest('a, button')) return
    dragStartXRef.current = e.clientX
    dragStartAngleRef.current = angle
    targetAngleRef.current = null
    setIsPaused(true)
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (dragStartXRef.current === null) return
    const dx = e.clientX - dragStartXRef.current
    setAngle(dragStartAngleRef.current + dx * 0.28)
  }

  function handlePointerUp() {
    dragStartXRef.current = null
  }

  // Determine which card is currently closest to the front
  const activeIndex = useMemo(() => {
    if (count === 0) return 0
    const normalized = (((-angle % 360) + 360) % 360) / stepAngle
    return Math.round(normalized) % count
  }, [angle, count, stepAngle])

  if (count === 0) return null

  return (
    <div
      className="relative overflow-hidden rounded-3xl border border-navy-100 bg-gradient-to-b from-navy-950/[0.03] via-white to-gold-500/[0.04] px-2 py-8 sm:px-6"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Top Status & Quick Controls Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 px-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-navy-600">
          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-gold-500" />
          <span>عرض بانوراما ثلاثي الأبعاد ({activeIndex + 1} / {count}) — مرّر أو اسحب أو استخدم الأسهم</span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            title="عكس اتجاه الدوران للخلف"
            onClick={() => {
              setDirection(-1)
              setIsPaused(false)
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
              direction === -1 && !isPaused
                ? 'border-gold-500 bg-gold-100 text-navy-950'
                : 'border-navy-200 bg-white text-navy-700 hover:bg-navy-50'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            لف للخلف
          </button>

          <button
            type="button"
            title={isPaused ? 'تشغيل الدوران التلقائي' : 'إيقاف الدوران مؤقتاً'}
            onClick={() => setIsPaused((p) => !p)}
            className="inline-flex items-center gap-1 rounded-lg border border-navy-200 bg-white px-2.5 py-1 text-xs font-bold text-navy-700 transition hover:bg-navy-50"
          >
            {isPaused ? <Play className="h-3.5 w-3.5 text-emerald-600" /> : <Pause className="h-3.5 w-3.5 text-amber-600" />}
            {isPaused ? 'تشغيل' : 'إيقاف'}
          </button>

          <button
            type="button"
            title="دوران للأمام"
            onClick={() => {
              setDirection(1)
              setIsPaused(false)
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
              direction === 1 && !isPaused
                ? 'border-gold-500 bg-gold-100 text-navy-950'
                : 'border-navy-200 bg-white text-navy-700 hover:bg-navy-50'
            }`}
          >
            <RotateCw className="h-3.5 w-3.5" />
            لف للأمام
          </button>
        </div>
      </div>

      {/* 3D Cylinder Stage */}
      <div className="relative flex h-[430px] items-center justify-center select-none sm:h-[455px]" style={{ perspective: '1450px' }}>
        {/* Left & Right Side Step Controls */}
        <button
          type="button"
          aria-label="الرجوع خطوة للخلف"
          onClick={() => stepBy(1)}
          className="absolute right-1 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-gold-400/60 bg-navy-950/90 text-gold-400 shadow-lg backdrop-blur-xs transition hover:scale-110 hover:bg-navy-900 sm:right-3 sm:h-12 sm:w-12"
        >
          <ChevronRight className="h-6 w-6" />
        </button>

        <button
          type="button"
          aria-label="التقدم خطوة للأمام"
          onClick={() => stepBy(-1)}
          className="absolute left-1 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-gold-400/60 bg-navy-950/90 text-gold-400 shadow-lg backdrop-blur-xs transition hover:scale-110 hover:bg-navy-900 sm:left-3 sm:h-12 sm:w-12"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>

        {/* Fast Back / Fast Forward Buttons on Sides */}
        <button
          type="button"
          title="رجوع سريع (3 خطوات)"
          onClick={() => stepBy(3)}
          className="absolute right-1.5 top-[64%] z-30 rounded-full border border-navy-200 bg-white/95 px-2.5 py-1 text-[11px] font-extrabold text-navy-900 shadow-md transition hover:border-gold-400 hover:bg-gold-50 sm:right-3"
        >
          رجوع سريع ↺
        </button>
        <button
          type="button"
          title="تقدم سريع (3 خطوات)"
          onClick={() => stepBy(-3)}
          className="absolute left-1.5 top-[64%] z-30 rounded-full border border-navy-200 bg-white/95 px-2.5 py-1 text-[11px] font-extrabold text-navy-900 shadow-md transition hover:border-gold-400 hover:bg-gold-50 sm:left-3"
        >
          ↻ تخطي سريع
        </button>

        {/* Rotating Vertical Cylinder */}
        <div
          className="relative h-full w-full"
          style={{
            transformStyle: 'preserve-3d',
            transform: `translateZ(-${radius}px) rotateY(${angle}deg)`,
          }}
        >
          {courses.map((course, idx) => {
            const cardAngle = idx * stepAngle
            const relRad = (((cardAngle + angle) % 360) * Math.PI) / 180
            const facing = Math.cos(relRad) // 1 = front center, -1 = back
            const isFront = facing > 0.2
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
              <div
                key={course.id}
                style={{
                  width: `${cardWidth}px`,
                  transform: `translate(-50%, -50%) rotateY(${cardAngle}deg) translateZ(${radius}px)`,
                  opacity: facing < -0.35 ? 0.12 : Math.max(0.28, 0.35 + facing * 0.65),
                  pointerEvents: isFront ? 'auto' : 'none',
                  zIndex: Math.round((facing + 1) * 10),
                }}
                className="card-surface absolute left-1/2 top-1/2 flex h-[390px] flex-col justify-between gap-3 rounded-2xl border border-navy-100 bg-white p-4 shadow-xl transition-shadow hover:border-gold-400 hover:shadow-2xl"
              >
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
          })}
        </div>
      </div>

      {/* Bottom Course Dots for Instant Jump */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
        {courses.map((course, idx) => (
          <button
            key={course.id}
            type="button"
            title={course.title_ar}
            onClick={() => {
              targetAngleRef.current = -idx * stepAngle
              setIsPaused(true)
            }}
            className={`h-2.5 rounded-full transition-all ${
              idx === activeIndex ? 'w-7 bg-gold-500' : 'w-2.5 bg-navy-200 hover:bg-navy-400'
            }`}
          />
        ))}
      </div>
    </div>
  )
}
