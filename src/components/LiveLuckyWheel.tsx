import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Sparkles, Trophy, X } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import type { LuckyWheelDraw } from '@/types/db'

const SLICE_COLORS = [
  '#0B2C71',
  '#D4AF37',
  '#1E40AF',
  '#059669',
  '#7C3AED',
  '#DC2626',
  '#0284C7',
  '#D97706',
]

const DISMISSED_WHEEL_KEY = 'ept_dismissed_wheel_id'

export function LiveLuckyWheel() {
  const [nowTick, setNowTick] = useState(() => Date.now())
  const [dismissedId, setDismissedId] = useState<string | null>(() => {
    try {
      return typeof window !== 'undefined' ? localStorage.getItem(DISMISSED_WHEEL_KEY) : null
    } catch {
      return null
    }
  })
  const [minimized, setMinimized] = useState(false)

  const { data: draw = null } = useQuery({
    queryKey: ['live-lucky-wheel'],
    refetchInterval: 5000,
    queryFn: async (): Promise<LuckyWheelDraw | null> => {
      const { data, error } = await supabase
        .from('lucky_wheel_draws')
        .select('*')
        .in('status', ['spinning', 'finished'])
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (error) return null
      return (data as LuckyWheelDraw | null) ?? null
    },
  })

  useEffect(() => {
    if (!draw || draw.status === 'finished' || Date.now() >= new Date(draw.ends_at).getTime()) return
    const timer = window.setInterval(() => setNowTick(Date.now()), 250)
    return () => window.clearInterval(timer)
  }, [draw?.id, draw?.status, draw?.ends_at])

  const timing = useMemo(() => {
    if (!draw) return null
    const startMs = new Date(draw.starts_at).getTime()
    const endMs = new Date(draw.ends_at).getTime()
    const totalMs = Math.max(1000, endMs - startMs)
    const elapsedMs = Math.max(0, nowTick - startMs)
    const progress = Math.min(1, elapsedMs / totalMs)
    const remainingSec = Math.max(0, Math.ceil((endMs - nowTick) / 1000))
    const isFinished = progress >= 1 || draw.status === 'finished'
    return { progress, remainingSec, isFinished }
  }, [draw, nowTick])

  function dismissWheel(id: string) {
    setDismissedId(id)
    try {
      localStorage.setItem(DISMISSED_WHEEL_KEY, id)
    } catch {
      // ignore storage errors
    }
  }

  if (!draw || !timing || draw.id === dismissedId) return null

  const participants = Array.isArray(draw.participants) && draw.participants.length > 0
    ? draw.participants.slice(0, 12)
    : [{ id: draw.winner_id || '1', name: draw.winner_name || 'مشارك', points: 50 }]

  // Ensure winner is in the visible slices
  const hasWinnerInSlices = participants.some(
    (p) => (draw.winner_id && p.id === draw.winner_id) || p.name === draw.winner_name,
  )
  const slices = hasWinnerInSlices
    ? participants
    : [...participants.slice(0, 11), { id: draw.winner_id || 'w', name: draw.winner_name, points: 50 }]

  const sliceAngle = 360 / slices.length
  const winnerIdx = Math.max(
    0,
    slices.findIndex((p) => (draw.winner_id && p.id === draw.winner_id) || p.name === draw.winner_name),
  )

  // Cubic ease-out so the wheel spins fast at first and slows dramatically onto the winner's slice
  const eased = 1 - Math.pow(1 - timing.progress, 3)
  const targetLandingAngle = 360 * 10 + (360 - (winnerIdx * sliceAngle + sliceAngle / 2))
  const currentRotation = timing.isFinished ? targetLandingAngle : eased * targetLandingAngle

  const gradientStops = slices
    .map((_, i) => {
      const c = SLICE_COLORS[i % SLICE_COLORS.length]
      return `${c} ${i * sliceAngle}deg ${(i + 1) * sliceAngle}deg`
    })
    .join(', ')

  if (minimized) {
    return (
      <button
        type="button"
        onClick={() => setMinimized(false)}
        className="fixed top-20 left-4 z-40 flex items-center gap-2 rounded-full border-2 border-gold-400 bg-navy-950 px-4 py-2 text-xs font-extrabold text-gold-300 shadow-2xl animate-bounce print:hidden"
      >
        <Sparkles className="h-4 w-4 text-gold-400" />
        {timing.isFinished ? `فائز السحب: ${draw.winner_name}` : `عجلة الحظ تدور الآن (${timing.remainingSec}ث)`}
      </button>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/80 p-4 backdrop-blur-sm print:hidden">
      <div className="relative w-full max-w-md space-y-4 rounded-3xl border-2 border-gold-400 bg-navy-950 p-6 text-center text-white shadow-[0_25px_80px_rgba(0,0,0,0.9)]">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMinimized(true)}
            className="rounded-xl bg-white/10 px-2.5 py-1 text-[11px] font-bold text-navy-100 hover:bg-white/20"
          >
            تصغير
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-400/20 px-3 py-1 text-xs font-extrabold text-gold-300">
            <Sparkles className="h-3.5 w-3.5" />
            بث مباشر الآن
          </span>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={() => dismissWheel(draw.id)}
            className="rounded-xl bg-white/10 p-1.5 text-navy-200 hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-1">
          <h2 className="text-xl font-black text-gold-400">{draw.title_ar}</h2>
          <p className="text-xs text-navy-200">الجائزة: {draw.prize_ar}</p>
        </div>

        {/* Wheel + Top Pointer */}
        <div className="relative mx-auto flex h-64 w-64 items-center justify-center">
          <div className="absolute -top-3 z-20 h-0 w-0 border-x-[12px] border-t-[20px] border-x-transparent border-t-gold-400 drop-shadow-lg" />
          <div
            className="relative h-60 w-60 rounded-full border-4 border-gold-400 shadow-[0_0_40px_rgba(212,175,55,0.45)] transition-transform duration-200 ease-linear"
            style={{
              background: `conic-gradient(${gradientStops})`,
              transform: `rotate(${currentRotation}deg)`,
            }}
          >
            {slices.map((s, idx) => {
              const mid = idx * sliceAngle + sliceAngle / 2
              return (
                <div
                  key={s.id + idx}
                  className="absolute inset-0 flex items-start justify-center pt-3"
                  style={{ transform: `rotate(${mid}deg)` }}
                >
                  <span className="max-w-[70px] truncate text-[10px] font-extrabold text-white drop-shadow">
                    {s.name.split(' ')[0]}
                  </span>
                </div>
              )
            })}
            <div className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-gold-300 bg-navy-950 text-xs font-black text-gold-400 shadow-lg">
              EPT
            </div>
          </div>
        </div>

        {timing.isFinished ? (
          <div className="space-y-2 rounded-2xl border-2 border-emerald-400 bg-emerald-500/20 p-4">
            <div className="flex items-center justify-center gap-2 text-emerald-300">
              <Trophy className="h-6 w-6" />
              <span className="text-sm font-extrabold">مبروك الفوز في السحب!</span>
            </div>
            <p className="text-xl font-black text-white">{draw.winner_name}</p>
            <p className="text-[11px] text-emerald-200">سيتم تسليم جائزة {draw.prize_ar} عبر الإدارة فوراً.</p>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/15 bg-white/5 p-3">
            <p className="text-xs font-bold text-navy-100">عجلة الحظ تدور لاختيار الفائز...</p>
            <p className="mt-1 text-lg font-black text-gold-400" dir="ltr">
              {timing.remainingSec}s
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
