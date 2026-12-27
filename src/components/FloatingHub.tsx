import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Bell, Bot, Film, MessageCircle, MessageSquare, Play, Sparkles, X } from 'lucide-react'
import { useAuth } from '@/features/auth/useAuth'
import { useAdminCounts } from '@/features/revenue/useRevenue'
import { useSiteSettings } from '@/features/settings/useSettings'
import { useMySupportMessages } from '@/features/support/useSupportMessages'
import { INTENSIVE_REEL_EVENT } from '@/lib/promoReel'
import { showSystemNotification } from '@/lib/pushNotify'

const LazyAcademyAssistant = lazy(() =>
  import('@/components/AcademyAssistant').then((m) => ({ default: m.AcademyAssistant }))
)
const LazyStudentSupportWidget = lazy(() =>
  import('@/components/StudentSupportWidget').then((m) => ({ default: m.StudentSupportWidget }))
)
const LazyPromoVideoPlayer = lazy(() =>
  import('@/components/PromoVideoPlayer').then((m) => ({ default: m.PromoVideoPlayer }))
)
const LazyLiveLuckyWheel = lazy(() =>
  import('@/components/LiveLuckyWheel').then((m) => ({ default: m.LiveLuckyWheel }))
)
const LazyCourseReelModal = lazy(() =>
  import('@/components/CourseReelAd').then((m) => ({ default: m.CourseReelModal }))
)

interface FloatingHubProps {
  waHref: string | null
}

export function FloatingHub({ waHref }: FloatingHubProps) {
  const { user, isAdmin, isLoading } = useAuth()
  const { pathname } = useLocation()
  const { data: site } = useSiteSettings()

  const [menuOpen, setMenuOpen] = useState(false)
  const [assistantOpen, setAssistantOpen] = useState(false)
  const [supportOpen, setSupportOpen] = useState(false)
  const [videoOpen, setVideoOpen] = useState(false)
  const [reelOpen, setReelOpen] = useState(false)

  // Track if lazy panels have been requested at least once (so chunks load on demand only)
  const [assistantMounted, setAssistantMounted] = useState(false)
  const [supportMounted, setSupportMounted] = useState(false)
  const [videoMounted, setVideoMounted] = useState(false)
  const [reelMounted, setReelMounted] = useState(false)

  const [bannerDismissed, setBannerDismissed] = useState(false)
  const lastNotifiedIdRef = useRef<string | null>(null)

  const studentSupportEnabled = !isLoading && Boolean(user && !isAdmin)
  const { data: supportMessages = [] } = useMySupportMessages(user?.id, studentSupportEnabled)
  const { data: adminCounts } = useAdminCounts(isAdmin)

  const unreadMsgs = supportMessages.filter((m) => m.sender_role === 'admin' && !m.is_read_by_student)
  const unreadFromAdmin = unreadMsgs.length
  const latestUnread = unreadMsgs[unreadMsgs.length - 1] ?? null

  const totalAdminPending = isAdmin
    ? (adminCounts?.payments ?? 0) +
      (adminCounts?.enrollments ?? 0) +
      (adminCounts?.orders ?? 0) +
      (adminCounts?.scholarships ?? 0)
    : 0

  const totalBadgeCount = isAdmin ? totalAdminPending : unreadFromAdmin

  const showPromoVideo =
    site?.promo_video_enabled !== false &&
    !pathname.startsWith('/admin') &&
    !pathname.startsWith('/signin') &&
    !pathname.startsWith('/signup')

  // Preserve real-time notification banner & push when admin replies to a student
  useEffect(() => {
    if (unreadFromAdmin > 0) {
      setBannerDismissed(false)
      if (latestUnread && latestUnread.id !== lastNotifiedIdRef.current) {
        lastNotifiedIdRef.current = latestUnread.id
        void showSystemNotification(
          'رسالة جديدة من إدارة أكاديمية EPT',
          latestUnread.body,
          `ept-support-${latestUnread.id}`
        )
      }
    }
  }, [unreadFromAdmin, latestUnread?.id, latestUnread?.body])

  // Preserve global custom event to open assistant from anywhere
  useEffect(() => {
    const onOpenAssistant = () => {
      setAssistantMounted(true)
      setAssistantOpen(true)
      setSupportOpen(false)
      setVideoOpen(false)
      setMenuOpen(false)
    }
    window.addEventListener('ept:open-assistant', onOpenAssistant)
    return () => window.removeEventListener('ept:open-assistant', onOpenAssistant)
  }, [])

  // Global custom event to open the Intensive Course Reel modal from anywhere
  useEffect(() => {
    const onOpenReel = () => {
      setReelMounted(true)
      setReelOpen(true)
      setMenuOpen(false)
    }
    window.addEventListener(INTENSIVE_REEL_EVENT, onOpenReel)
    return () => window.removeEventListener(INTENSIVE_REEL_EVENT, onOpenReel)
  }, [])

  // Close menu with Escape key
  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  function openAssistant() {
    setMenuOpen(false)
    setSupportOpen(false)
    setVideoOpen(false)
    setAssistantMounted(true)
    setAssistantOpen(true)
  }

  function openSupport() {
    setMenuOpen(false)
    setAssistantOpen(false)
    setVideoOpen(false)
    setSupportMounted(true)
    setSupportOpen(true)
  }

  function openVideo() {
    setMenuOpen(false)
    setAssistantOpen(false)
    setSupportOpen(false)
    setVideoMounted(true)
    setVideoOpen(true)
  }

  return (
    <>
      {/* Student real-time admin reply top banner */}
      {studentSupportEnabled && !supportOpen && unreadFromAdmin > 0 && !bannerDismissed && latestUnread && (
        <div className="fixed top-20 left-4 right-4 z-50 mx-auto max-w-md rounded-2xl border-2 border-gold-400 bg-navy-950 p-3.5 text-white shadow-2xl print:hidden">
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={openSupport}
              className="flex flex-1 items-start gap-2.5 text-right"
            >
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gold-400 text-navy-950">
                <Bell className="h-4 w-4 animate-bounce" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-gold-300">
                  لديك {unreadFromAdmin} رسالة جديدة من الإدارة
                </p>
                <p className="mt-0.5 line-clamp-2 text-xs text-white">{latestUnread.body}</p>
                <p className="mt-1 text-[10px] font-semibold text-gold-400 underline">
                  اضغط هنا للرد أو عرض الرسالة
                </p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setBannerDismissed(true)}
              aria-label="إغلاق التنبيه"
              className="rounded-lg p-1 text-navy-300 hover:bg-navy-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Subtle backdrop when quick menu is expanded */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={() => setMenuOpen(false)}
            className="fixed inset-0 z-30 bg-navy-950/25 backdrop-blur-[1px] print:hidden"
          />
        )}
      </AnimatePresence>

      {/* Unified Floating Hub Dock */}
      <div className="fixed bottom-5 left-5 z-40 flex flex-col items-start gap-2.5 print:hidden">
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, y: 14, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-start gap-2"
            >
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false)
                  setReelMounted(true)
                  setReelOpen(true)
                }}
                className="flex items-center gap-2.5 rounded-full border border-gold-400/70 bg-gradient-to-l from-navy-950 via-navy-900 to-navy-950 px-4 py-2.5 text-xs font-bold text-gold-200 shadow-lift transition hover:scale-[1.03]"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gold-400 text-navy-950">
                  <Play className="h-3.5 w-3.5 fill-current" />
                </span>
                <span>إعلان مبادرة الإجازة المكثفة</span>
              </button>

              <button
                type="button"
                onClick={openAssistant}
                className="flex items-center gap-2.5 rounded-full border border-gold-400/60 bg-navy-900 px-4 py-2.5 text-xs font-bold text-white shadow-lift transition hover:scale-[1.03] hover:bg-navy-800"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gold-400 text-navy-950">
                  <Bot className="h-4 w-4" />
                </span>
                <span>{isAdmin ? 'مساعد الإدارة الذكي' : 'المساعد الذكي'}</span>
                {isAdmin && totalAdminPending > 0 && (
                  <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                    {totalAdminPending}
                  </span>
                )}
              </button>

              {studentSupportEnabled && (
                <button
                  type="button"
                  onClick={openSupport}
                  className="flex items-center gap-2.5 rounded-full border border-gold-300 bg-white px-4 py-2.5 text-xs font-bold text-navy-900 shadow-lift transition hover:scale-[1.03] hover:bg-gold-50"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-navy-900 text-gold-400">
                    <MessageSquare className="h-4 w-4" />
                  </span>
                  <span>تواصل مع الإدارة</span>
                  {unreadFromAdmin > 0 && (
                    <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                      {unreadFromAdmin}
                    </span>
                  )}
                </button>
              )}

              {waHref && (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-full border border-emerald-400/60 bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-lift transition hover:scale-[1.03] hover:bg-emerald-500"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/20 text-white">
                    <MessageCircle className="h-4 w-4" />
                  </span>
                  <span>واتساب الدعم الفني</span>
                </a>
              )}

              {showPromoVideo && (
                <button
                  type="button"
                  onClick={openVideo}
                  className="flex items-center gap-2.5 rounded-full border border-gold-400/60 bg-navy-950 px-4 py-2.5 text-xs font-bold text-gold-200 shadow-lift transition hover:scale-[1.03] hover:bg-navy-900"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gold-400/20 text-gold-400">
                    <Film className="h-4 w-4" />
                  </span>
                  <span>فيديو جولة المنصة</span>
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Trigger Button */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={() => {
            setAssistantOpen(false)
            setSupportOpen(false)
            setMenuOpen((v) => !v)
          }}
          aria-label={menuOpen ? 'إغلاق المساعدة السريعة' : 'فتح المساعدة والدعم'}
          aria-expanded={menuOpen}
          className="relative flex h-13 items-center gap-2 rounded-full border-2 border-gold-400/70 bg-navy-950 px-4 text-xs font-extrabold text-gold-300 shadow-lift transition-colors hover:bg-navy-900 sm:text-sm"
        >
          <motion.span
            animate={{ rotate: menuOpen ? 90 : 0 }}
            transition={{ duration: 0.2 }}
            className="flex items-center justify-center"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
          </motion.span>
          <span className="hidden sm:inline">{menuOpen ? 'إغلاق' : 'مساعدة ودعم'}</span>
          {!menuOpen && totalBadgeCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-extrabold text-white ring-2 ring-navy-950">
              {totalBadgeCount > 99 ? '+99' : totalBadgeCount}
            </span>
          )}
        </motion.button>
      </div>

      {/* Lazy-mounted interactive panels (zero initial bundle impact) */}
      <Suspense fallback={null}>
        {assistantMounted && (
          <LazyAcademyAssistant
            hideTrigger
            controlledOpen={assistantOpen}
            onOpenChange={setAssistantOpen}
          />
        )}
        {supportMounted && (
          <LazyStudentSupportWidget
            hideTrigger
            hideBanner
            controlledOpen={supportOpen}
            onOpenChange={setSupportOpen}
          />
        )}
        {videoMounted && (
          <LazyPromoVideoPlayer
            modalMode
            controlledOpen={videoOpen}
            onClose={() => setVideoOpen(false)}
          />
        )}
        <LazyLiveLuckyWheel />
        {reelMounted && (
          <LazyCourseReelModal open={reelOpen} onClose={() => setReelOpen(false)} />
        )}
      </Suspense>
    </>
  )
}
