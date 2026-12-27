import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ExternalLink, Maximize2, Play, Sparkles, Volume2, VolumeX, X } from 'lucide-react'
import {
  INTENSIVE_COURSE_ID,
  INTENSIVE_REEL_TITLE,
  INTENSIVE_REEL_URL,
  INTENSIVE_REEL_VIDEO_ID,
} from '@/lib/promoReel'

interface CourseReelSidebarProps {
  onDismiss: () => void
  onExpand: () => void
}

export function CourseReelSidebar({ onDismiss, onExpand }: CourseReelSidebarProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const [muted, setMuted] = useState(true)

  const embedSrc = `https://www.youtube.com/embed/${INTENSIVE_REEL_VIDEO_ID}?playsinline=1&rel=0&modestbranding=1&enablejsapi=1`

  function sendYouTubeCommand(func: string) {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: 'command', func, args: [] }),
        '*',
      )
    } catch {
      // ignore cross-origin failure before iframe readiness
    }
  }

  function toggleMute() {
    const nextMuted = !muted
    setMuted(nextMuted)
    sendYouTubeCommand(nextMuted ? 'mute' : 'unMute')
    sendYouTubeCommand('playVideo')
  }

  return (
    <motion.aside
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94, y: 8 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="overflow-hidden rounded-3xl border border-gold-400/50 bg-navy-950 text-white shadow-lift lg:sticky lg:top-24 print:hidden"
    >
      <div className="flex items-center justify-between gap-2 bg-navy-900/95 px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-gold-400" />
          <span className="truncate text-xs font-extrabold text-gold-200">إعلان المبادرة</span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            title={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            className="rounded-lg bg-white/10 p-1.5 text-gold-300 transition hover:bg-white/20"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onExpand}
            aria-label="تكبير الشاشة"
            title="تكبير الشاشة"
            className="rounded-lg bg-white/10 p-1.5 text-navy-100 transition hover:bg-white/20 hover:text-gold-300"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="إخفاء الإعلان"
            title="إخفاء الإعلان"
            className="rounded-lg bg-rose-500/80 p-1.5 text-white transition hover:bg-rose-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="relative aspect-[9/16] max-h-[460px] w-full bg-black">
        <iframe
          ref={iframeRef}
          src={embedSrc}
          title={INTENSIVE_REEL_TITLE}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          className="h-full w-full border-0"
        />
      </div>

      <div className="space-y-2 bg-gradient-to-t from-navy-950 to-navy-900/90 p-3">
        <div>
          <p className="text-xs font-extrabold text-gold-200">{INTENSIVE_REEL_TITLE}</p>
          <p className="mt-0.5 text-[11px] text-navy-200">شاهد شرح العرض المكثف للإجازة كاملةً</p>
        </div>
        <button
          type="button"
          onClick={onExpand}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gold-400 px-3 py-2 text-xs font-extrabold text-navy-950 transition hover:bg-gold-300"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          <span>تكبير الشاشة والمشاهدة بالصوت</span>
        </button>
      </div>
    </motion.aside>
  )
}

interface CourseReelModalProps {
  open: boolean
  onClose: () => void
}

export function CourseReelModal({ open, onClose }: CourseReelModalProps) {
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  const modalEmbedSrc = `https://www.youtube.com/embed/${INTENSIVE_REEL_VIDEO_ID}?autoplay=1&mute=0&playsinline=1&rel=0&modestbranding=1`

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-navy-950/85 p-3 sm:p-5 backdrop-blur-md print:hidden"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92vh] w-full max-w-[420px] flex-col overflow-hidden rounded-3xl border-2 border-gold-400/75 bg-navy-950 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 bg-navy-900 px-4 py-3 text-white">
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gold-400 text-navy-950">
                  <Play className="h-3.5 w-3.5 fill-current" />
                </span>
                <span className="truncate text-xs font-extrabold text-gold-200 sm:text-sm">
                  {INTENSIVE_REEL_TITLE}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <a
                  href={INTENSIVE_REEL_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="فتح على YouTube"
                  aria-label="فتح على YouTube"
                  className="rounded-xl bg-white/10 p-1.5 text-navy-100 transition hover:bg-white/20 hover:text-gold-300"
                >
                  <ExternalLink className="h-4 w-4" />
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="إغلاق الفيديو"
                  title="إغلاق الفيديو"
                  className="rounded-xl bg-rose-500/85 p-1.5 text-white transition hover:bg-rose-600"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="relative aspect-[9/16] max-h-[72vh] w-full bg-black">
              <iframe
                src={modalEmbedSrc}
                title={INTENSIVE_REEL_TITLE}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                className="h-full w-full border-0"
              />
            </div>

            <div className="flex items-center justify-between gap-2 bg-navy-900 px-4 py-3">
              <Link
                to={`/courses/${INTENSIVE_COURSE_ID}`}
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gold-400 px-3.5 py-2 text-xs font-extrabold text-navy-950 transition hover:bg-gold-300"
              >
                تفاصيل عرض الإجازة المكثف ↗
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/20 px-3 py-2 text-xs font-bold text-navy-100 transition hover:bg-white/10"
              >
                إغلاق
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
