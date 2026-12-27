import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Film, Minimize2, Volume2, VolumeX, X } from 'lucide-react'
import { useSiteSettings } from '@/features/settings/useSettings'

const DEFAULT_PROMO_URL = 'https://youtu.be/z2YpIKxuM5w'
const DISMISS_KEY = 'ept_promo_video_closed_v1'

function extractYouTubeId(rawUrl: string): string | null {
  try {
    const trimmed = rawUrl.trim()
    if (!trimmed) return null
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed
    const url = new URL(trimmed)
    const host = url.hostname.replace(/^www\./, '')
    if (host === 'youtu.be') {
      const id = url.pathname.split('/').filter(Boolean)[0]
      return id || null
    }
    if (host.includes('youtube.com')) {
      const v = url.searchParams.get('v')
      if (v) return v
      const parts = url.pathname.split('/').filter(Boolean)
      const markerIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts' || p === 'live')
      if (markerIdx >= 0 && parts[markerIdx + 1]) return parts[markerIdx + 1]
    }
  } catch {
    // ignore malformed URL
  }
  return null
}

interface PromoVideoPlayerProps {
  controlledOpen?: boolean
  onClose?: () => void
  modalMode?: boolean
}

export function PromoVideoPlayer({
  controlledOpen,
  onClose,
  modalMode = false,
}: PromoVideoPlayerProps = {}) {
  const { pathname } = useLocation()
  const { data: site } = useSiteSettings()
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const [closed, setClosed] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && localStorage.getItem(DISMISS_KEY) === '1'
    } catch {
      return false
    }
  })
  const [minimized, setMinimized] = useState(false)
  const [muted, setMuted] = useState(true)

  const enabled = site?.promo_video_enabled !== false
  const videoUrl = (site?.promo_video_url ?? '').trim() || DEFAULT_PROMO_URL
  const videoId = useMemo(() => extractYouTubeId(videoUrl), [videoUrl])

  // Hide inside Admin dashboard and Auth pages so it stays focused on browsing/marketing pages
  const hiddenRoute =
    pathname.startsWith('/admin') || pathname.startsWith('/signin') || pathname.startsWith('/signup')

  useEffect(() => {
    setMuted(true)
  }, [videoId])

  if (!enabled || !videoId || hiddenRoute) return null
  if (modalMode && !controlledOpen) return null

  const embedSrc = `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&loop=1&playlist=${videoId}&playsinline=1&rel=0&modestbranding=1&enablejsapi=1`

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

  function handleClose() {
    if (modalMode) {
      onClose?.()
      return
    }
    setClosed(true)
    try {
      localStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // ignore
    }
  }

  function handleReopen() {
    setClosed(false)
    setMinimized(false)
    try {
      localStorage.removeItem(DISMISS_KEY)
    } catch {
      // ignore
    }
  }

  if (modalMode) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/75 p-4 backdrop-blur-xs print:hidden"
        onClick={handleClose}
      >
        <div
          className="w-full max-w-2xl overflow-hidden rounded-3xl border-2 border-gold-400/80 bg-navy-950 shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-2 bg-navy-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2 min-w-0">
              <Film className="h-4 w-4 shrink-0 text-gold-400" />
              <span className="truncate text-sm font-bold text-gold-200">جولة سريعة في منصة أكاديمية EPT</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
                title={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
                className="inline-flex items-center gap-1 rounded-xl bg-white/10 px-2.5 py-1.5 text-xs font-bold text-gold-300 transition hover:bg-white/20"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                <span>{muted ? 'تشغيل الصوت' : 'كتم'}</span>
              </button>
              <button
                type="button"
                onClick={handleClose}
                aria-label="إغلاق الفيديو"
                title="إغلاق الفيديو"
                className="rounded-xl bg-rose-500/85 p-1.5 text-white transition hover:bg-rose-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="relative aspect-video w-full bg-black">
            <iframe
              ref={iframeRef}
              src={embedSrc}
              title="فيديو تعريفي بمنصة أكاديمية EPT"
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              className="h-full w-full border-0"
            />
          </div>
        </div>
      </div>
    )
  }

  if (closed || minimized) {
    return (
      <button
        type="button"
        onClick={handleReopen}
        title="مشاهدة فيديو شرح المنصة"
        className="fixed bottom-20 left-4 z-30 flex items-center gap-1.5 rounded-full border border-gold-400/70 bg-navy-950/95 px-3 py-1.5 text-[11px] font-bold text-gold-300 shadow-lg backdrop-blur-xs transition hover:scale-105 hover:bg-navy-900 lg:bottom-5 lg:left-40 print:hidden"
      >
        <Film className="h-3.5 w-3.5 text-gold-400" />
        <span>فيديو المنصة (40ث)</span>
      </button>
    )
  }

  return (
    <div className="fixed bottom-20 left-3 z-30 w-60 overflow-hidden rounded-2xl border-2 border-gold-400/80 bg-navy-950 shadow-2xl sm:left-4 sm:w-72 lg:bottom-5 lg:left-40 print:hidden">
      <div className="flex items-center justify-between gap-1.5 bg-navy-900 px-2.5 py-1.5 text-white">
        <div className="flex items-center gap-1.5 min-w-0">
          <Film className="h-3.5 w-3.5 shrink-0 text-gold-400" />
          <span className="truncate text-[11px] font-bold text-gold-200">جولة سريعة في المنصة</span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            title={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
            className="rounded-lg bg-white/10 p-1 text-gold-300 transition hover:bg-white/20"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setMinimized(true)}
            aria-label="تصغير الفيديو"
            title="تصغير الفيديو"
            className="rounded-lg bg-white/10 p-1 text-navy-100 transition hover:bg-white/20"
          >
            <Minimize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleClose}
            aria-label="إغلاق الفيديو"
            title="إغلاق الفيديو"
            className="rounded-lg bg-rose-500/80 p-1 text-white transition hover:bg-rose-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="relative aspect-video w-full bg-black">
        <iframe
          ref={iframeRef}
          src={embedSrc}
          title="فيديو تعريفي بمنصة أكاديمية EPT"
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
          className="h-full w-full border-0"
        />
      </div>
    </div>
  )
}
