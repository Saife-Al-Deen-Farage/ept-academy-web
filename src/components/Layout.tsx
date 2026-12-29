import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  Bell,
  ChevronDown,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  Menu,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  User,
  X,
} from 'lucide-react'
import { showSystemNotification, subscribeToWebPush } from '@/lib/pushNotify'
import { supabase } from '@/lib/supabase'
import { FloatingHub } from '@/components/FloatingHub'
import { FooterAccreditationsBar } from '@/components/FooterAccreditationsBar'
import { InstallAppButton } from '@/components/InstallAppButton'
import { GoldBadge } from '@/components/ui/Badge'
import { BrandLogo } from '@/components/ui/BrandLogo'
import { Button, ButtonLink } from '@/components/ui/Button'
import { useAuth } from '@/features/auth/useAuth'
import { useAnnouncements } from '@/features/content/useContent'
import { useCourses } from '@/features/courses/useCourses'
import { useMyNotices } from '@/features/notices/useNotices'
import { useFeaturedScholarship, useMyScholarshipEnrollments } from '@/features/scholarship/useScholarship'
import { useSiteSettings, useThemeSettings } from '@/features/settings/useSettings'
import { useAdminSupportInbox } from '@/features/support/useSupportMessages'
import { socialPlatformLabels } from '@/lib/labels'
import { cn, isInternalUrl, safeUrl, whatsappLink } from '@/lib/utils'

function NavItem({ to, label, onClick, end }: { to: string; label: string; onClick?: () => void; end?: boolean }) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onClick}
      className={({ isActive }) =>
        cn(
          'rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors whitespace-nowrap',
          isActive ? 'bg-navy-50 text-navy-800 font-semibold' : 'text-navy-700 hover:bg-navy-50/70'
        )
      }
    >
      {label}
    </NavLink>
  )
}

export function Layout() {
  const { user, profile, isAdmin, isStaff, isLoading, signOut, refreshProfile } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()
  const [refreshing, setRefreshing] = useState(false)
  const [confirmName, setConfirmName] = useState('')
  const [confirmPhone, setConfirmPhone] = useState('')
  const [confirmSaving, setConfirmSaving] = useState(false)
  const [confirmError, setConfirmError] = useState('')
  const [receiptModal, setReceiptModal] = useState<{ url: string; isPdf: boolean } | null>(null)

  useEffect(() => {
    if (profile) {
      setConfirmPhone((prev) => prev || profile.phone || '')
      setConfirmName((prev) => prev || profile.full_name || '')
    }
  }, [profile?.id, profile?.phone, profile?.full_name])

  useEffect(() => {
    function onOpenReceipt(e: Event) {
      const ce = e as CustomEvent<{ url: string; isPdf: boolean }>
      if (ce.detail?.url) {
        e.preventDefault()
        setReceiptModal(ce.detail)
      }
    }
    window.addEventListener('ept:open-receipt', onOpenReceipt)
    return () => window.removeEventListener('ept:open-receipt', onOpenReceipt)
  }, [])
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported'
    return Notification.permission
  })
  const { data: inboxRows = [] } = useAdminSupportInbox(isAdmin)
  const unreadMessagesCount = inboxRows.filter((m) => m.sender_role === 'student' && !m.is_read_by_admin).length
  const { data: newLeadsCount = 0 } = useQuery({
    queryKey: ['admin', 'new-leads-count'],
    enabled: isAdmin,
    queryFn: async () => {
      const { count } = await supabase
        .from('leads')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'new')
      return count ?? 0
    },
  })
  const unreadInboxCount = unreadMessagesCount + newLeadsCount
  const inboxBadgeText = unreadInboxCount > 99 ? '+99' : String(unreadInboxCount)
  const [menuOpen, setMenuOpen] = useState(false)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const accountMenuRef = useRef<HTMLDivElement | null>(null)
  const [userTheme, setUserTheme] = useState<'dark_tech' | 'obsidian_gold' | 'classic' | null>(() => {
    if (typeof window === 'undefined') return null
    const saved = localStorage.getItem('ept_user_theme')
    if (saved === 'dark_tech' || saved === 'obsidian_gold' || saved === 'classic') return saved
    return null
  })
  const { data: topBars = [] } = useAnnouncements({ placement: 'top_bar' })
  const { data: courses = [] } = useCourses(false)
  const { data: scholarship } = useFeaturedScholarship()
  const { data: site } = useSiteSettings()
  const { data: theme } = useThemeSettings()
  const { data: myScholarships = [] } = useMyScholarshipEnrollments(user?.id)
  const { data: myNotices = [] } = useMyNotices(!isLoading && Boolean(user && !isAdmin))
  const [dismissedNoticeIds, setDismissedNoticeIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return []
    try {
      return JSON.parse(localStorage.getItem('ept_dismissed_top_notices') || '[]') as string[]
    } catch {
      return []
    }
  })
  const [policyNoticeDismissed, setPolicyNoticeDismissed] = useState<boolean>(() => {
    try {
      return typeof window !== 'undefined' && localStorage.getItem('ept_policy_1acc_dismissed_v2') === '1'
    } catch {
      return false
    }
  })

  function dismissPolicyNotice() {
    setPolicyNoticeDismissed(true)
    try {
      localStorage.setItem('ept_policy_1acc_dismissed_v2', '1')
    } catch {
      // ignore
    }
  }

  const [noticeNowTick, setNoticeNowTick] = useState(() => Date.now())
  const activeTopNotice =
    myNotices.find(
      (n) =>
        !dismissedNoticeIds.includes(n.id) &&
        (!n.ends_at || new Date(n.ends_at).getTime() > noticeNowTick),
    ) ?? null

  useEffect(() => {
    if (!activeTopNotice?.ends_at) return
    const timer = window.setInterval(() => setNoticeNowTick(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [activeTopNotice?.ends_at])

  function formatNoticeTimer(endsAt: string | null | undefined): { ended: boolean; text: string } | null {
    if (!endsAt) return null
    const diffMs = new Date(endsAt).getTime() - noticeNowTick
    const ended = diffMs <= 0
    const absSec = Math.floor(Math.abs(diffMs) / 1000)
    const days = Math.floor(absSec / 86400)
    const hours = Math.floor((absSec % 86400) / 3600)
    const mins = Math.floor((absSec % 3600) / 60)
    const secs = absSec % 60
    const parts = [
      days > 0 ? `${days} يوم` : '',
      hours > 0 || days > 0 ? `${hours} س` : '',
      `${mins} د`,
      !ended ? `${secs} ث` : '',
    ].filter(Boolean)
    return {
      ended,
      text: ended ? `⏱️ تم انتهاء الحدث منذ ${parts.join(' و ')}` : `⏳ متبقي: ${parts.join(' : ')}`,
    }
  }

  useEffect(() => {
    if (!user || isAdmin || myNotices.length === 0) return
    let seen: string[] = []
    try {
      seen = JSON.parse(localStorage.getItem('ept_notified_notice_ids') || '[]') as string[]
    } catch {
      seen = []
    }
    const unseen = myNotices.filter((n) => !seen.includes(n.id))
    if (unseen.length > 0) {
      const latest = unseen[0]
      void showSystemNotification(
        `أكاديمية EPT: ${latest.title_ar}`,
        latest.body_ar || 'لديك إشعار جديد من إدارة الأكاديمية',
        `ept-notice-${latest.id}`,
      )
      try {
        const nextSeen = Array.from(new Set([...seen, ...unseen.map((n) => n.id)])).slice(-50)
        localStorage.setItem('ept_notified_notice_ids', JSON.stringify(nextSeen))
      } catch {
        // ignore
      }
    }
  }, [myNotices, user, isAdmin])

  async function handleAdminRefresh() {
    setRefreshing(true)
    await queryClient.invalidateQueries()
    setTimeout(() => setRefreshing(false), 600)
  }

  async function handleEnableDeviceNotifications() {
    if (typeof window === 'undefined' || !('Notification' in window)) return
    const res = await Notification.requestPermission().catch(() => 'default' as NotificationPermission)
    setNotifPermission(res)
    if (res === 'granted' && user?.id) {
      await subscribeToWebPush(user.id)
    }
  }

  function dismissTopNotice(id: string) {
    const next = [...dismissedNoticeIds, id]
    setDismissedNoticeIds(next)
    try {
      localStorage.setItem('ept_dismissed_top_notices', JSON.stringify(next))
    } catch {
      // ignore
    }
  }

  const effectiveTheme = userTheme ?? theme?.id ?? 'classic'

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', effectiveTheme)
  }, [effectiveTheme])

  // Close menus on route change
  useEffect(() => {
    setMenuOpen(false)
    setAccountMenuOpen(false)
  }, [location.pathname])

  // Close desktop account dropdown on outside click or Escape
  useEffect(() => {
    if (!accountMenuOpen) return
    const onPointerDown = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false)
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountMenuOpen(false)
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [accountMenuOpen])

  function toggleDarkLight() {
    const isCurrentlyDark = effectiveTheme === 'dark_tech' || effectiveTheme === 'obsidian_gold'
    const next = isCurrentlyDark ? 'classic' : 'dark_tech'
    setUserTheme(next)
    localStorage.setItem('ept_user_theme', next)
  }

  const firstName = profile?.full_name?.trim().split(' ')[0] || 'حسابي'

  const hasGold = myScholarships.some((s) => s.status === 'approved' || s.status === 'completed')
  const waHref = site?.whatsapp_support ? whatsappLink(site.whatsapp_support, 'مرحباً، أستفسر عن أكاديمية EPT') : null

  const tickerItems: Array<{ label: string; to: string | null; isExternal?: boolean }> =
    topBars.length > 0
      ? topBars.map((bar) => {
          const url = safeUrl(bar.cta_url)
          return {
            label: bar.body_ar ? `${bar.title_ar} — ${bar.body_ar}` : bar.title_ar,
            to: url,
            isExternal: url ? !isInternalUrl(url) : false,
          }
        })
      : [
          ...(scholarship
            ? [{ label: `★ ${scholarship.title_ar}: ${scholarship.tagline_ar}`, to: '/scholarship' }]
            : []),
          ...courses.slice(0, 6).map((c) => ({
            label: `دورة: ${c.title_ar}`,
            to: `/courses/${c.id}`,
          })),
        ]

  async function handleSignOut() {
    try {
      await signOut()
    } catch {
      // ignore signOut errors and navigate safely
    }
    setConfirmName('')
    setConfirmPhone('')
    setMenuOpen(false)
    navigate('/')
  }

  return (
    <div className="flex min-h-screen flex-col bg-paper text-navy-950">
      {tickerItems.length > 0 && (
        <div className="overflow-hidden bg-navy-900 py-2 text-xs font-medium text-white sm:text-sm" dir="ltr">
          <div className="flex w-max animate-marquee items-center gap-8 whitespace-nowrap hover:[animation-play-state:paused]">
            {[...tickerItems, ...tickerItems].map((item, idx) => (
              <span key={idx} className="inline-flex items-center gap-2" dir="rtl">
                <span className="rounded bg-gold-400 px-1.5 py-0.5 text-[11px] font-bold text-navy-950">جديد</span>
                {item.to ? (
                  item.isExternal ? (
                    <a href={item.to} target="_blank" rel="noopener noreferrer" className="hover:text-gold-300">
                      {item.label}
                    </a>
                  ) : (
                    <Link to={item.to} className="hover:text-gold-300">
                      {item.label}
                    </Link>
                  )
                ) : (
                  <span>{item.label}</span>
                )}
              </span>
            ))}
          </div>
        </div>
      )}

      <header className="sticky top-0 z-30 border-b border-navy-100/90 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/" onClick={() => setMenuOpen(false)} className="flex items-center gap-2.5 shrink-0">
            <BrandLogo size="md" priority />
            <div>
              <p className="text-sm font-bold text-navy-800 sm:text-base">{site?.academy_name || 'أكاديمية EPT'}</p>
              <p className="text-[11px] text-navy-500 hidden sm:block">{site?.tagline || 'نُعلّم مهارات اليوم'}</p>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="rounded-lg p-2 text-navy-700 hover:bg-navy-50 lg:hidden"
            aria-label="القائمة"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <nav className="hidden items-center gap-1 lg:flex">
            <NavItem to="/courses" label="الدورات" />
            <NavItem to="/scholarship" label="المنحة" />
            <NavItem to="/kids-coding" label="دبلومة الأطفال" />
            <NavItem to="/products" label="المنتجات" />
            <NavItem to="/certificates" label="الشهادات" />
            <NavItem to="/leaderboard" label="الدوري" />
            <NavItem to="/rooms" label="الغرف" />
            {isAdmin && <NavItem to="/admin" end label="الأدمن" />}
            {!isAdmin && isStaff && (
              <>
                <NavItem to="/admin/courses" label="إدارة الدورات" />
                <NavItem to="/admin/exams" label="الامتحانات" />
                <NavItem to="/admin/promo" label="إشعارات الطلاب" />
              </>
            )}
          </nav>

          <div className="hidden items-center gap-2 lg:flex">
            <button
              type="button"
              onClick={toggleDarkLight}
              aria-label={effectiveTheme === 'dark_tech' || effectiveTheme === 'obsidian_gold' ? 'التبديل للوضع الفاتح' : 'التبديل للوضع المظلم'}
              title={effectiveTheme === 'dark_tech' || effectiveTheme === 'obsidian_gold' ? 'التبديل للوضع الفاتح' : 'التبديل للوضع المظلم'}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-navy-200 bg-white text-navy-700 transition hover:border-gold-400 hover:bg-navy-50"
            >
              {effectiveTheme === 'dark_tech' || effectiveTheme === 'obsidian_gold' ? <Sun className="h-4 w-4 text-gold-400" /> : <Moon className="h-4 w-4" />}
            </button>
            <InstallAppButton variant="outline" size="sm" label="التطبيق" />
            {isAdmin && (
              <Link
                to="/admin/inbox"
                title="صندوق رسائل الطلاب"
                className="relative flex h-9 items-center gap-1.5 rounded-xl border border-navy-200 bg-white px-2.5 text-xs font-bold text-navy-800 transition hover:border-gold-400 hover:bg-navy-50"
              >
                <Bell className={`h-4 w-4 ${unreadInboxCount > 0 ? 'animate-pulse text-rose-600' : 'text-navy-600'}`} />
                {unreadInboxCount > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-extrabold text-white">
                    {inboxBadgeText}
                  </span>
                )}
              </Link>
            )}
            {hasGold && <GoldBadge compact />}
            {user ? (
              <div ref={accountMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((v) => !v)}
                  aria-expanded={accountMenuOpen}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-navy-200 bg-white px-3 text-xs font-bold text-navy-900 transition hover:border-gold-400 hover:bg-navy-50"
                >
                  <User className="h-3.5 w-3.5 text-gold-600" />
                  <span className="max-w-[90px] truncate">{firstName}</span>
                  <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', accountMenuOpen && 'rotate-180')} />
                </button>

                <AnimatePresence>
                  {accountMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.16 }}
                      className="absolute left-0 top-11 z-40 w-56 overflow-hidden rounded-2xl border border-navy-100 bg-white p-1.5 shadow-lift"
                    >
                      <div className="border-b border-navy-100 px-3 py-2">
                        <p className="truncate text-xs font-extrabold text-navy-950">{profile?.full_name || user.email}</p>
                        <p className="truncate text-[11px] text-navy-500">{user.email}</p>
                      </div>
                      <div className="flex flex-col gap-0.5 py-1.5">
                        <NavItem to="/student/courses" label="دوراتي" onClick={() => setAccountMenuOpen(false)} />
                        <NavItem to="/student/scholarship" label="منحتي والأقساط" onClick={() => setAccountMenuOpen(false)} />
                        <NavItem to="/student/payments" label="مدفوعاتي" onClick={() => setAccountMenuOpen(false)} />
                        <NavItem to="/student/orders" label="طلبات المنتجات" onClick={() => setAccountMenuOpen(false)} />
                        <NavItem to="/student/profile" label="الملف الشخصي" onClick={() => setAccountMenuOpen(false)} />
                      </div>
                      <div className="border-t border-navy-100 pt-1.5">
                        <button
                          type="button"
                          onClick={handleSignOut}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-50"
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          <span>تسجيل الخروج</span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              <>
                <ButtonLink to="/signin" variant="outline" size="sm">
                  دخول
                </ButtonLink>
                <ButtonLink to="/signup" variant="gold" size="sm">
                  حساب جديد
                </ButtonLink>
              </>
            )}
          </div>
        </div>

        <AnimatePresence>
          {menuOpen && (
            <motion.nav
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden border-t border-navy-100 bg-white lg:hidden"
            >
              <div className="flex max-h-[80vh] flex-col gap-3 overflow-y-auto px-4 py-4">
                <div className="space-y-1">
                  <p className="px-2.5 text-[11px] font-bold text-navy-400">استكشف الأكاديمية</p>
                  <div className="grid grid-cols-2 gap-1">
                    <NavItem to="/courses" label="الدورات" onClick={() => setMenuOpen(false)} />
                    <NavItem to="/scholarship" label="المنحة الشاملة" onClick={() => setMenuOpen(false)} />
                    <NavItem to="/kids-coding" label="دبلومة الأطفال" onClick={() => setMenuOpen(false)} />
                    <NavItem to="/products" label="المنتجات الرقمية" onClick={() => setMenuOpen(false)} />
                    <NavItem to="/certificates" label="الشهادات" onClick={() => setMenuOpen(false)} />
                    <NavItem to="/leaderboard" label="دوري النقاط" onClick={() => setMenuOpen(false)} />
                    <NavItem to="/rooms" label="غرف المحاضرات" onClick={() => setMenuOpen(false)} />
                    <NavItem to="/presentations" label="العروض التفاعلية" onClick={() => setMenuOpen(false)} />
                  </div>
                </div>

                {user && (
                  <div className="space-y-1 border-t border-navy-100 pt-3">
                    <p className="px-2.5 text-[11px] font-bold text-navy-400">حسابي</p>
                    <div className="grid grid-cols-2 gap-1">
                      <NavItem to="/student/courses" label="دوراتي" onClick={() => setMenuOpen(false)} />
                      <NavItem to="/student/scholarship" label="منحتي والأقساط" onClick={() => setMenuOpen(false)} />
                      <NavItem to="/student/payments" label="مدفوعاتي" onClick={() => setMenuOpen(false)} />
                      <NavItem to="/student/orders" label="طلبات المنتجات" onClick={() => setMenuOpen(false)} />
                      <NavItem to="/student/profile" label="الملف الشخصي" onClick={() => setMenuOpen(false)} />
                    </div>
                  </div>
                )}

                {(isAdmin || isStaff) && (
                  <div className="space-y-1 border-t border-navy-100 pt-3">
                    <p className="px-2.5 text-[11px] font-bold text-navy-400">لوحة التحكم</p>
                    <div className="flex flex-col gap-1">
                      {isAdmin && (
                        <>
                          <NavItem to="/admin" label="لوحة تحكم الأدمن" onClick={() => setMenuOpen(false)} />
                          <NavItem to="/admin/promo" label="أكواد الخصم والمسوّقين" onClick={() => setMenuOpen(false)} />
                          <NavItem
                            to="/admin/inbox"
                            label={unreadInboxCount > 0 ? `رسائل الطلاب (${inboxBadgeText} جديد)` : 'رسائل الطلاب (الإنبوكس)'}
                            onClick={() => setMenuOpen(false)}
                          />
                        </>
                      )}
                      {!isAdmin && isStaff && (
                        <>
                          <NavItem to="/admin/courses" label="إدارة الدورات" onClick={() => setMenuOpen(false)} />
                          <NavItem to="/admin/exams" label="الامتحانات والأسئلة" onClick={() => setMenuOpen(false)} />
                          <NavItem to="/admin/promo" label="إشعارات الطلاب" onClick={() => setMenuOpen(false)} />
                        </>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 border-t border-navy-100 pt-3">
                  <button
                    type="button"
                    onClick={toggleDarkLight}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-navy-200 bg-white px-3 py-2 text-xs font-bold text-navy-800 hover:bg-navy-50"
                  >
                    {effectiveTheme === 'dark_tech' || effectiveTheme === 'obsidian_gold' ? (
                      <>
                        <Sun className="h-4 w-4 text-gold-400" />
                        الوضع الفاتح
                      </>
                    ) : (
                      <>
                        <Moon className="h-4 w-4" />
                        الوضع المظلم
                      </>
                    )}
                  </button>
                  <InstallAppButton variant="gold" size="sm" label="تحميل التطبيق" />
                  {user ? (
                    <div className="flex w-full items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-2 min-w-0">
                        {hasGold && <GoldBadge compact />}
                        <span className="text-xs font-semibold text-navy-600 truncate">{profile?.full_name}</span>
                      </div>
                      <Button variant="outline" size="sm" onClick={handleSignOut}>
                        خروج
                      </Button>
                    </div>
                  ) : (
                    <div className="flex w-full gap-2 pt-1">
                      <ButtonLink to="/signin" variant="outline" size="sm" className="flex-1" onClick={() => setMenuOpen(false)}>
                        دخول
                      </ButtonLink>
                      <ButtonLink to="/signup" variant="gold" size="sm" className="flex-1" onClick={() => setMenuOpen(false)}>
                        حساب جديد
                      </ButtonLink>
                    </div>
                  )}
                </div>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      {!location.pathname.startsWith('/admin') && !policyNoticeDismissed && (
        <div className="border-b border-gold-400/50 bg-gradient-to-l from-navy-950 via-navy-900 to-navy-950 px-4 py-2.5 text-white shadow-sm print:hidden">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gold-400 text-navy-950">
                <ShieldCheck className="h-4 w-4" />
              </span>
              <div className="min-w-0 text-xs">
                <p className="font-bold text-gold-300">تنبيه تنظيمي — سياسة الشفافية وتكافؤ الفرص</p>
                <p className="text-navy-100 leading-relaxed">
                  يُسمح بحساب واحد فقط (بريد إلكتروني واحد) من نفس الجهاز أو الهاتف؛ وفي حال تسجيل أكثر من حساب من نفس
                  الجهاز يتعرض الحساب الزائد أو المكرر للمراجعة والحذف دورياً لضمان شفافية الأعداد الحقيقية ووصول
                  الخدمات لمستحقيها مع الحفاظ الكامل على حسابك الأساسي.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Link
                to="/privacy"
                className="rounded-lg border border-gold-400/50 bg-gold-400/15 px-2.5 py-1 text-[11px] font-bold text-gold-200 transition hover:bg-gold-400 hover:text-navy-950"
              >
                التفاصيل
              </Link>
              <button
                type="button"
                onClick={dismissPolicyNotice}
                aria-label="إغلاق التنبيه"
                className="rounded-lg p-1 text-navy-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {user &&
        !isAdmin &&
        activeTopNotice &&
        !(
          !location.pathname.startsWith('/admin') &&
          !policyNoticeDismissed &&
          activeTopNotice.title_ar === 'تنبيه تنظيمي — سياسة الشفافية وتكافؤ الفرص'
        ) && (
        <div className="border-b border-gold-400/50 bg-gradient-to-l from-navy-950 via-navy-900 to-navy-950 px-4 py-2.5 text-white shadow-sm print:hidden">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gold-400 text-navy-950">
                <Megaphone className="h-4 w-4" />
              </span>
              <div className="min-w-0 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-bold text-gold-300">{activeTopNotice.title_ar}</p>
                  {(() => {
                    const t = formatNoticeTimer(activeTopNotice.ends_at)
                    if (!t) return null
                    return (
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 text-[11px] font-extrabold',
                          t.ended ? 'bg-rose-500/25 text-rose-200' : 'bg-gold-400/20 text-gold-200',
                        )}
                      >
                        {t.text}
                      </span>
                    )
                  })()}
                </div>
                {activeTopNotice.body_ar && (
                  <p className="text-navy-100 line-clamp-2">{activeTopNotice.body_ar}</p>
                )}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {safeUrl(activeTopNotice.whatsapp_group_url) && (
                <a
                  href={safeUrl(activeTopNotice.whatsapp_group_url)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500"
                >
                  فتح الرابط
                </a>
              )}
              <button
                type="button"
                onClick={() => dismissTopNotice(activeTopNotice.id)}
                aria-label="إغلاق الإعلان"
                className="rounded-lg p-1 text-navy-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:py-8">
        {(location.pathname !== '/' || (isAdmin && location.pathname.startsWith('/admin'))) && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
            <div>
              {location.pathname !== '/' && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.history.length > 1) {
                      navigate(-1)
                    } else {
                      navigate(location.pathname.startsWith('/admin') ? '/admin' : '/')
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-navy-200 bg-white px-3 py-1.5 text-xs font-bold text-navy-800 shadow-2xs transition hover:bg-navy-50"
                >
                  <ArrowRight className="h-4 w-4" />
                  رجوع للخلف
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {user && notifPermission === 'default' && (
                <button
                  type="button"
                  onClick={handleEnableDeviceNotifications}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-gold-400 bg-gold-50 px-3 py-1.5 text-xs font-bold text-navy-900 shadow-2xs transition hover:bg-gold-100"
                >
                  <Bell className="h-3.5 w-3.5 text-gold-600" />
                  تفعيل إشعارات التطبيق
                </button>
              )}
              {isAdmin && location.pathname.startsWith('/admin') && (
                <button
                  type="button"
                  onClick={handleAdminRefresh}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-navy-200 bg-white px-3 py-1.5 text-xs font-bold text-navy-800 shadow-2xs transition hover:bg-navy-50"
                >
                  <RefreshCw className={cn('h-3.5 w-3.5 text-gold-600', refreshing && 'animate-spin')} />
                  {refreshing ? 'جاري التحديث...' : 'تحديث البيانات'}
                </button>
              )}
            </div>
          </div>
        )}
        <Outlet />
      </main>

      <footer className="border-t border-white/10 bg-navy-950 text-navy-100">
        {/* Persistent Accreditations & Cooperation Protocols Bar (Visible on every page) */}
        <FooterAccreditationsBar />

        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:grid-cols-3">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <BrandLogo size="md" />
              <div>
                <span className="block font-extrabold text-white">{site?.academy_name || 'أكاديمية EPT'}</span>
                <span className="block text-[11px] text-gold-300" dir="ltr">
                  {site?.tagline_en || 'Learn Today .. Build Tomorrow'}
                </span>
              </div>
            </div>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                site?.address || 'سوهاج جهينة بجوار شركة المياه',
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-gold-400/45 bg-gold-400/15 px-3 py-2 text-xs font-bold text-gold-300 transition hover:bg-gold-400 hover:text-navy-950"
            >
              <MapPin className="h-4 w-4 shrink-0" />
              <span>{site?.address || 'سوهاج – جهينة، بجوار شركة المياه'} — اضغط لفتح الموقع على الخريطة ↗</span>
            </a>
            {site?.phone && (
              <div>
                <a
                  href={whatsappLink(site.phone, 'مرحباً، أستفسر عن برامج أكاديمية EPT') ?? `tel:${site.phone}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold-300 hover:text-gold-200 hover:underline"
                  dir="ltr"
                >
                  {site.phone}
                </a>
              </div>
            )}
            <div>
              <a
                href={`mailto:${site?.email?.trim() || 'info@eptacademy.site'}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold-300 hover:text-gold-200 hover:underline"
                dir="ltr"
              >
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <span>{site?.email?.trim() || 'info@eptacademy.site'}</span>
              </a>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="font-bold text-white">روابط سريعة</p>
            <div className="grid grid-cols-2 gap-1.5 text-xs text-navy-200 sm:grid-cols-1">
              <Link to="/courses" className="hover:text-gold-300">الدورات المتاحة</Link>
              <Link to="/scholarship" className="hover:text-gold-300">المنحة الشاملة</Link>
              <Link to="/kids-coding" className="hover:text-gold-300">دبلومة الأطفال</Link>
              <Link to="/products" className="hover:text-gold-300">المنتجات الرقمية</Link>
              <Link to="/certificates" className="hover:text-gold-300">الشهادات والامتحانات الدولية</Link>
              <Link to="/presentations" className="hover:text-gold-300">العروض التقديمية التفاعلية</Link>
              <Link to="/instructor/apply" className="hover:text-gold-300">التقديم كمدرب بالأكاديمية</Link>
              <Link to="/privacy" className="hover:text-gold-300">سياسة الخصوصية والشروط</Link>
            </div>
          </div>

          <div className="space-y-2.5 text-sm">
            <p className="font-bold text-white">تواصل معنا</p>
            <div className="flex flex-wrap gap-2">
              {site?.social_links
                ?.map((s) => ({
                  ...s,
                  href: safeUrl(
                    s.url.includes('linkedin.com/company/')
                      ? s.url.replace(/\/admin\/?.*$/, '/')
                      : s.url,
                  ),
                }))
                .filter((s): s is { platform: string; url: string; href: string } => Boolean(s.href))
                .map((s, idx) => (
                  <a
                    key={`${s.platform}-${idx}`}
                    href={s.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-medium text-navy-100 ring-1 ring-navy-700 hover:bg-navy-800 hover:text-gold-300"
                  >
                    {socialPlatformLabels[s.platform.toLowerCase()] ?? s.platform}
                  </a>
                ))}
              {waHref && (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  واتساب الدعم الفني
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="border-t border-white/10 px-4 py-3 text-center text-[11px] text-navy-300">
          © {new Date().getFullYear()} {site?.academy_name || 'أكاديمية EPT'} — جميع الحقوق محفوظة.
        </div>
      </footer>

      <FloatingHub waHref={waHref} />

      {receiptModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/80 p-4 backdrop-blur-xs"
          onClick={() => setReceiptModal(null)}
        >
          <div
            className="w-full max-w-2xl space-y-3 rounded-3xl border border-navy-200 bg-white p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-navy-950">معاينة إيصال الدفع</h3>
              <div className="flex items-center gap-2">
                <a
                  href={receiptModal.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl border border-navy-200 px-3 py-1 text-xs font-bold text-navy-700 hover:bg-navy-50"
                >
                  فتح بالحجم الكامل ↗
                </a>
                <button
                  type="button"
                  onClick={() => setReceiptModal(null)}
                  className="rounded-xl bg-navy-100 px-3 py-1 text-xs font-bold text-navy-900 hover:bg-navy-200"
                >
                  إغلاق ✕
                </button>
              </div>
            </div>
            <div className="max-h-[75vh] overflow-auto rounded-2xl bg-navy-50 p-2 flex items-center justify-center">
              {receiptModal.isPdf ? (
                <iframe src={receiptModal.url} title="إيصال الدفع" className="h-[70vh] w-full rounded-xl" />
              ) : (
                <img
                  src={receiptModal.url}
                  alt="إيصال الدفع"
                  className="max-h-[72vh] w-auto rounded-xl object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {user &&
        profile &&
        !isAdmin &&
        profile.name_confirmed === false &&
        Boolean(user.app_metadata?.provider && user.app_metadata.provider !== 'email') && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={async (e: FormEvent) => {
              e.preventDefault()
              const trimmedName = confirmName.trim()
              const trimmedPhone = confirmPhone.replace(/[^\d+]/g, '').trim()
              const phoneDigits = trimmedPhone.replace(/\D/g, '')
              if (trimmedName.length < 4) {
                setConfirmError('يرجى كتابة اسمك الكامل الحقيقي (الاسم الثنائي أو الثلاثي على الأقل).')
                return
              }
              if (phoneDigits.length < 10) {
                setConfirmError('يرجى إدخال رقم هاتف صحيح لا يقل عن 10 أرقام للتواصل.')
                return
              }
              setConfirmError('')
              setConfirmSaving(true)
              try {
                const { error } = await supabase
                  .from('profiles')
                  .update({
                    full_name: trimmedName,
                    phone: trimmedPhone,
                    name_confirmed: true,
                  })
                  .eq('id', user.id)
                if (error) throw error
                await refreshProfile()
              } catch (err) {
                setConfirmError(err instanceof Error ? err.message : 'تعذر حفظ البيانات')
              } finally {
                setConfirmSaving(false)
              }
            }}
            className="w-full max-w-md space-y-4 rounded-3xl border-2 border-gold-400 bg-white p-6 shadow-2xl"
          >
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-navy-950">تأكيد بياناتك الشخصية</h3>
              <p className="text-xs leading-relaxed text-navy-600">
                أهلاً بك في أكاديمية EPT! يرجى كتابة <strong>اسمك الحقيقي يدوياً</strong> (كما تحب أن يظهر في شهاداتك المعتمدة) وتأكيد رقم هاتفك قبل المتابعة، بدلاً من الاعتماد على اسم حساب Google / Facebook.
              </p>
            </div>
            <div className="space-y-3">
              <label className="block space-y-1 text-xs font-bold text-navy-800">
                <span>الاسم الكامل الحقيقي *</span>
                <input
                  type="text"
                  required
                  placeholder="مثال: أحمد محمد علي"
                  value={confirmName}
                  onChange={(e) => setConfirmName(e.target.value)}
                  className="w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm text-navy-950 focus:border-gold-400 focus:outline-none"
                />
              </label>
              <label className="block space-y-1 text-xs font-bold text-navy-800">
                <span>رقم الهاتف / الواتساب *</span>
                <input
                  type="tel"
                  required
                  dir="ltr"
                  inputMode="numeric"
                  placeholder="010..."
                  value={confirmPhone}
                  onChange={(e) => setConfirmPhone(e.target.value.replace(/[^\d+]/g, ''))}
                  className="w-full rounded-xl border border-navy-200 bg-white px-3 py-2.5 text-sm text-navy-950 focus:border-gold-400 focus:outline-none"
                />
              </label>
            </div>
            {confirmError && <p className="text-xs font-bold text-rose-600">{confirmError}</p>}
            <Button type="submit" variant="gold" className="w-full" loading={confirmSaving}>
              تأكيد وحفظ البيانات للمتابعة
            </Button>
          </form>
        </div>
      )}
    </div>
  )
}
