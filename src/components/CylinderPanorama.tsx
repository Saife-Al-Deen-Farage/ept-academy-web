import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, RotateCw } from 'lucide-react'

interface CylinderPanoramaProps<T> {
  items: T[]
  getKey: (item: T) => string
  getLabel: (item: T) => string
  renderCard: (item: T, isFront: boolean) => ReactNode
  cardHeightClass?: string
  stageHeightClass?: string
  dark?: boolean
  statusLabel?: string
}

/** Shared 3D vertical cylindrical panorama with slow auto-spin, side step/fast buttons, and drag support. */
export function CylinderPanorama<T>({
  items,
  getKey,
  getLabel,
  renderCard,
  cardHeightClass = 'h-[390px]',
  stageHeightClass = 'h-[430px] sm:h-[455px]',
  dark = false,
  statusLabel = 'عرض بانوراما ثلاثي الأبعاد',
}: CylinderPanoramaProps<T>) {
  const count = items.length
  const stepAngle = count > 0 ? 360 / count : 360

  const [angle, setAngle] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [direction, setDirection] = useState<1 | -1>(1)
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

  const { cardWidth, radius } = useMemo(() => {
    const w = viewportWidth < 640 ? 255 : viewportWidth < 1024 ? 300 : 340
    if (count <= 1) return { cardWidth: w, radius: 0 }
    if (count === 2) return { cardWidth: w, radius: 220 }
    const gap = viewportWidth < 640 ? 26 : 44
    const minRadius = Math.round(((w + gap) * count) / (2 * Math.PI))
    return { cardWidth: w, radius: Math.max(minRadius, viewportWidth < 640 ? 260 : 420) }
  }, [count, viewportWidth])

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

  const activeIndex = useMemo(() => {
    if (count === 0) return 0
    const normalized = (((-angle % 360) + 360) % 360) / stepAngle
    return Math.round(normalized) % count
  }, [angle, count, stepAngle])

  if (count === 0) return null

  const controlBtnClass = (active: boolean) =>
    dark
      ? `inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
          active
            ? 'border-gold-400 bg-gold-400 text-navy-950'
            : 'border-white/15 bg-white/10 text-white hover:bg-white/20'
        }`
      : `inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition ${
          active
            ? 'border-gold-500 bg-gold-100 text-navy-950'
            : 'border-navy-200 bg-white text-navy-700 hover:bg-navy-50'
        }`

  return (
    <div
      className={`relative overflow-hidden rounded-3xl px-2 py-7 sm:px-6 ${
        dark
          ? 'border border-gold-400/20 bg-navy-950 text-white shadow-lift'
          : 'border border-navy-100 bg-gradient-to-b from-navy-950/[0.03] via-white to-gold-500/[0.04]'
      }`}
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {/* Top Status & Quick Controls Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 px-2">
        <div className={`flex items-center gap-2 text-xs font-semibold ${dark ? 'text-navy-100' : 'text-navy-600'}`}>
          <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-gold-400" />
          <span>
            {statusLabel} ({activeIndex + 1} / {count}) — مرّر أو اسحب أو استخدم الأسهم
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            title="عكس اتجاه الدوران للخلف"
            onClick={() => {
              setDirection(-1)
              setIsPaused(false)
            }}
            className={controlBtnClass(direction === -1 && !isPaused)}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            لف للخلف
          </button>

          <button
            type="button"
            title={isPaused ? 'تشغيل الدوران التلقائي' : 'إيقاف الدوران مؤقتاً'}
            onClick={() => setIsPaused((p) => !p)}
            className={controlBtnClass(false)}
          >
            {isPaused ? (
              <Play className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Pause className="h-3.5 w-3.5 text-amber-500" />
            )}
            {isPaused ? 'تشغيل' : 'إيقاف'}
          </button>

          <button
            type="button"
            title="دوران للأمام"
            onClick={() => {
              setDirection(1)
              setIsPaused(false)
            }}
            className={controlBtnClass(direction === 1 && !isPaused)}
          >
            <RotateCw className="h-3.5 w-3.5" />
            لف للأمام
          </button>
        </div>
      </div>

      {/* 3D Cylinder Stage */}
      <div className={`relative flex items-center justify-center select-none ${stageHeightClass}`} style={{ perspective: '1450px' }}>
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

        <div
          className="relative h-full w-full"
          style={{
            transformStyle: 'preserve-3d',
            transform: `translateZ(-${radius}px) rotateY(${angle}deg)`,
          }}
        >
          {items.map((item, idx) => {
            const cardAngle = idx * stepAngle
            const relRad = (((cardAngle + angle) % 360) * Math.PI) / 180
            const facing = Math.cos(relRad)
            const isFront = facing > 0.2

            return (
              <div
                key={getKey(item)}
                style={{
                  width: `${cardWidth}px`,
                  transform: `translate(-50%, -50%) rotateY(${cardAngle}deg) translateZ(${radius}px)`,
                  opacity: facing < -0.35 ? 0.12 : Math.max(0.28, 0.35 + facing * 0.65),
                  pointerEvents: isFront ? 'auto' : 'none',
                  zIndex: Math.round((facing + 1) * 10),
                }}
                className={`absolute left-1/2 top-1/2 ${cardHeightClass}`}
              >
                {renderCard(item, isFront)}
              </div>
            )
          })}
        </div>
      </div>

      {/* Bottom Dots */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
        {items.map((item, idx) => (
          <button
            key={getKey(item)}
            type="button"
            title={getLabel(item)}
            onClick={() => {
              targetAngleRef.current = -idx * stepAngle
              setIsPaused(true)
            }}
            className={`h-2.5 rounded-full transition-all ${
              idx === activeIndex
                ? 'w-7 bg-gold-400'
                : dark
                  ? 'w-2.5 bg-white/25 hover:bg-white/50'
                  : 'w-2.5 bg-navy-200 hover:bg-navy-400'
            }`}
          />
        ))}
      </div>
    </div>
  )
}
