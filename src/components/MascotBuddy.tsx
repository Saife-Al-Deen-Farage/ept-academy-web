import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'

type MascotMood = 'idle' | 'amazed' | 'casual'

export function MascotBuddy() {
  const [hidden, setHidden] = useState(false)
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 })
  const [mood, setMood] = useState<MascotMood>('idle')
  const [bubble, setBubble] = useState('')
  const buddyRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (hidden) return
    const handleMove = (e: MouseEvent) => {
      const el = buddyRef.current
      if (el) {
        const rect = el.getBoundingClientRect()
        const cx = rect.left + rect.width / 2
        const cy = rect.top + rect.height / 2
        const angle = Math.atan2(e.clientY - cy, e.clientX - cx)
        const dist = Math.min(4.5, Math.hypot(e.clientX - cx, e.clientY - cy) / 45)
        setEyeOffset({ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist })
      }

      const target = e.target as HTMLElement | null
      const moodEl = target?.closest?.('[data-mascot-mood]') as HTMLElement | null
      const nextMood = (moodEl?.getAttribute('data-mascot-mood') as MascotMood | null) ?? 'idle'
      setMood(nextMood)
      if (nextMood === 'amazed') {
        setBubble(moodEl?.getAttribute('data-mascot-text') || 'واو! شهادة قوية جداً 🤩')
      } else if (nextMood === 'casual') {
        setBubble(moodEl?.getAttribute('data-mascot-text') || 'مجاني؟ ده سهل أوي 😎')
      } else {
        setBubble('')
      }
    }

    window.addEventListener('mousemove', handleMove, { passive: true })
    return () => window.removeEventListener('mousemove', handleMove)
  }, [hidden])

  if (hidden) return null

  return (
    <div
      ref={buddyRef}
      className="fixed bottom-24 left-5 z-40 hidden select-none flex-col items-center gap-1.5 lg:flex print:hidden"
    >
      {bubble && (
        <div className="animate-bounce rounded-2xl border border-gold-300 bg-navy-950 px-3 py-1.5 text-[11px] font-bold text-gold-300 shadow-lg whitespace-nowrap">
          {bubble}
        </div>
      )}

      <div className="group relative">
        <button
          type="button"
          onClick={() => setHidden(true)}
          aria-label="إخفاء المساعد التفاعلي"
          className="absolute -top-2 -right-2 hidden h-5 w-5 items-center justify-center rounded-full bg-navy-900 text-white shadow group-hover:flex"
        >
          <X className="h-3 w-3" />
        </button>

        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent('ept:open-assistant'))}
          title="اضغط لفتح المساعد الذكي"
          aria-label="فتح المساعد الذكي"
          className={`flex h-14 w-14 cursor-pointer items-center justify-center rounded-2xl border-2 shadow-lift transition-transform duration-200 hover:scale-110 ${
            mood === 'amazed'
              ? 'scale-110 border-gold-400 bg-navy-900 shadow-[0_0_24px_rgba(246,188,51,0.65)]'
              : mood === 'casual'
                ? 'border-navy-300 bg-navy-800'
                : 'border-gold-300/70 bg-navy-950'
          }`}
        >
          <svg viewBox="0 0 64 64" className="h-12 w-12" aria-hidden="true">
            {/* Antenna */}
            <line x1="32" y1="6" x2="32" y2="14" stroke="#F6BC33" strokeWidth="3" strokeLinecap="round" />
            <circle cx="32" cy="5" r="3.5" fill={mood === 'amazed' ? '#FDE047' : '#F6BC33'} />

            {/* Face screen */}
            <rect x="10" y="14" width="44" height="36" rx="12" fill="#0B2C71" stroke="#F6BC33" strokeWidth="2.5" />

            {/* Left Eye */}
            <g transform={`translate(${eyeOffset.x}, ${eyeOffset.y})`}>
              {mood === 'amazed' ? (
                <text x="22" y="33" textAnchor="middle" fontSize="13" fill="#FDE047">★</text>
              ) : (
                <>
                  <circle cx="22" cy="29" r={mood === 'casual' ? 4.2 : 5.2} fill="#FFFFFF" />
                  <circle cx="22" cy="29" r="2.4" fill="#060F26" />
                  {mood === 'casual' && <rect x="16" y="23" width="12" height="5" fill="#0B2C71" />}
                </>
              )}
            </g>

            {/* Right Eye */}
            <g transform={`translate(${eyeOffset.x}, ${eyeOffset.y})`}>
              {mood === 'amazed' ? (
                <text x="42" y="33" textAnchor="middle" fontSize="13" fill="#FDE047">★</text>
              ) : (
                <>
                  <circle cx="42" cy="29" r={mood === 'casual' ? 4.2 : 5.2} fill="#FFFFFF" />
                  <circle cx="42" cy="29" r="2.4" fill="#060F26" />
                  {mood === 'casual' && <rect x="36" y="23" width="12" height="5" fill="#0B2C71" />}
                </>
              )}
            </g>

            {/* Mouth */}
            {mood === 'amazed' ? (
              <ellipse cx="32" cy="41" rx="4.5" ry="5.5" fill="#F6BC33" />
            ) : mood === 'casual' ? (
              <path d="M25 41 Q33 43 39 38" stroke="#F6BC33" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            ) : (
              <path d="M26 40 Q32 45 38 40" stroke="#F6BC33" strokeWidth="2.5" fill="none" strokeLinecap="round" />
            )}
          </svg>
        </button>
      </div>
    </div>
  )
}
