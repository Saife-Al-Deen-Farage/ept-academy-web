import { useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, Bell, CheckCircle2, Download, Eye, Inbox, MessageCircle, MessageSquare, Smartphone, Sparkles, Trash2, XCircle } from 'lucide-react'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { Table } from '@/components/ui/Table'
import { useAuth } from '@/features/auth/useAuth'
import { useAllProfiles } from '@/features/profile/useProfile'
import { useCourses } from '@/features/courses/useCourses'
import { useAllExamsAdmin } from '@/features/exams/useExams'
import { useCertificatesAdmin } from '@/features/exams/useExams'
import { useInstructorAppsAdmin, useLiveRooms, useRoomTicketsAdmin } from '@/features/community/useCommunity'
import { useVipSubsAdmin } from '@/features/vip/useVip'
import { useProducts } from '@/features/products/useProducts'
import {
  revenueByItem,
  revenueRangeLabels,
  summarizeRevenue,
  useAdminCounts,
  useDeleteRevenueEntry,
  useRevenueEntries,
  type RevenueRange,
} from '@/features/revenue/useRevenue'
import { useSchedules } from '@/features/schedule/useSchedule'
import { useBankSettings } from '@/features/settings/useSettings'
import { useAdminSupportInbox, useSendAdminSupportReply } from '@/features/support/useSupportMessages'
import { downloadExcel } from '@/lib/csv'
import { paymentMethodLabels, revenueSourceLabels } from '@/lib/labels'
import { openReceipt } from '@/lib/storage'
import { supabase } from '@/lib/supabase'
import { formatDateTimeAr, formatEgp, whatsappLink } from '@/lib/utils'
import type { AppInstallClaim, LuckyWheelDraw, RevenueEntry } from '@/types/db'

export function AdminDashboardPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [range, setRange] = useState<RevenueRange>('30d')
  const [selectedMonth, setSelectedMonth] = useState('')
  const { data: profiles = [] } = useAllProfiles()
  const sendReply = useSendAdminSupportReply()
  const [chatTarget, setChatTarget] = useState<{ studentId: string; name: string; item: string } | null>(null)
  const [chatBody, setChatBody] = useState('')
  const [chatSent, setChatSent] = useState('')
  const { data: counts } = useAdminCounts()
  const { data: entries = [], isLoading } = useRevenueEntries(range, selectedMonth)
  const deleteRevenue = useDeleteRevenueEntry()
  const { data: courses = [] } = useCourses(true)
  const { data: products = [] } = useProducts(true)
  const { data: exams = [] } = useAllExamsAdmin()
  const { data: schedules = [] } = useSchedules()
  const { data: bank } = useBankSettings()
  const { data: inboxRows = [] } = useAdminSupportInbox(true)
  const { data: certs = [] } = useCertificatesAdmin()
  const { data: roomTickets = [] } = useRoomTicketsAdmin(true)
  const { data: rooms = [] } = useLiveRooms()
  const { data: instructorApps = [] } = useInstructorAppsAdmin()
  const { data: vipSubs = [] } = useVipSubsAdmin(true)
  const unreadSupportCount = inboxRows.filter((m) => m.sender_role === 'student' && !m.is_read_by_admin).length
  const pendingCertReviews = certs.filter((c) => c.status === 'pending_review').length
  const pendingRoomTickets = roomTickets.filter((t) => t.status === 'pending').length
  const pendingRooms = rooms.filter(
    (r) =>
      r.price_status === 'pending' ||
      (!r.is_active && r.price_status !== 'rejected') ||
      (r.has_certificate && !r.certificate_approved),
  ).length
  const pendingInstructors = instructorApps.filter((a) => a.status === 'pending').length
  const pendingVipSubs = vipSubs.filter((v) => v.status === 'pending').length

  const { data: newLeadsCount = 0 } = useQuery({
    queryKey: ['admin', 'new-leads-count'],
    queryFn: async () => {
      const { count } = await supabase
        .from('leads')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'new')
      return count ?? 0
    },
  })
  const inboxTotalCount = unreadSupportCount + newLeadsCount

  const { data: playClaims = [] } = useQuery({
    queryKey: ['admin', 'app-install-claims'],
    queryFn: async (): Promise<AppInstallClaim[]> => {
      const { data, error } = await supabase
        .from('app_install_claims')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50)
      if (error) return []
      return (data as AppInstallClaim[]) ?? []
    },
  })
  const pendingPlayClaims = playClaims.filter((c) => c.status === 'pending').length

  const { data: latestWheelDraw = null } = useQuery({
    queryKey: ['admin', 'latest-lucky-wheel'],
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

  const [claimBusyId, setClaimBusyId] = useState<string | null>(null)
  const [wheelTitle, setWheelTitle] = useState('السحب المباشر على حساب Cloud AI')
  const [wheelPrize, setWheelPrize] = useState('حساب Cloud AI / ChatGPT Plus')
  const [wheelDuration, setWheelDuration] = useState('60')
  const [wheelWinnerMode, setWheelWinnerMode] = useState<'weighted' | 'manual'>('weighted')
  const [wheelManualWinnerId, setWheelManualWinnerId] = useState('')
  const [wheelBusy, setWheelBusy] = useState(false)
  const [wheelFeedback, setWheelFeedback] = useState('')

  async function handleDecidePlayClaim(claim: AppInstallClaim, approve: boolean) {
    setClaimBusyId(claim.id)
    try {
      const note = approve ? 'تمت مراجعة صورة التثبيت وإضافة +50 نقطة لحسابك' : 'لم يتم التأكد من صورة تثبيت التطبيق من Google Play'
      const { error } = await supabase
        .from('app_install_claims')
        .update({
          status: approve ? 'approved' : 'rejected',
          decision_reason: note,
          decided_by: user?.id ?? null,
          decided_at: new Date().toISOString(),
        })
        .eq('id', claim.id)
      if (error) throw error
      await queryClient.invalidateQueries({ queryKey: ['admin', 'app-install-claims'] })
      await queryClient.invalidateQueries({ queryKey: ['leaderboard'] })
    } finally {
      setClaimBusyId(null)
    }
  }

  async function handleStartLiveWheel() {
    const studentProfiles = profiles.filter((p) => p.role === 'student')
    if (studentProfiles.length === 0) {
      setWheelFeedback('لا يوجد طلاب مسجلون حالياً لإجراء السحب.')
      return
    }
    let chosen = studentProfiles[0]
    if (wheelWinnerMode === 'manual') {
      const found = studentProfiles.find((p) => p.id === wheelManualWinnerId)
      if (!found) {
        setWheelFeedback('يرجى اختيار الطالب الفائز من القائمة أولاً.')
        return
      }
      chosen = found
    } else {
      // Weighted random based on points (minimum weight 10 so everyone has a base chance)
      const weights = studentProfiles.map((p) => Math.max(10, (p.points ?? 0) + 10))
      const totalWeight = weights.reduce((a, b) => a + b, 0)
      let roll = Math.random() * totalWeight
      for (let i = 0; i < studentProfiles.length; i++) {
        roll -= weights[i]
        if (roll <= 0) {
          chosen = studentProfiles[i]
          break
        }
      }
    }

    const durationSec = Math.max(5, Math.min(300, Number(wheelDuration) || 60))
    const now = new Date()
    const endsAt = new Date(now.getTime() + durationSec * 1000)
    const participants = [...studentProfiles]
      .sort((a, b) => (b.points ?? 0) - (a.points ?? 0))
      .slice(0, 12)
      .map((p) => ({ id: p.id, name: p.full_name || p.phone || 'طالب', points: p.points ?? 0 }))

    setWheelBusy(true)
    setWheelFeedback('')
    try {
      // Cancel previous active draws
      await supabase
        .from('lucky_wheel_draws')
        .update({ status: 'cancelled' })
        .in('status', ['spinning', 'finished'])

      const { error } = await supabase.from('lucky_wheel_draws').insert({
        title_ar: wheelTitle.trim() || 'السحب المباشر',
        prize_ar: wheelPrize.trim() || 'حساب Cloud AI',
        spin_duration_seconds: durationSec,
        status: 'spinning',
        winner_id: chosen.id,
        winner_name: chosen.full_name || chosen.phone || 'طالب بالأكاديمية',
        participants,
        starts_at: now.toISOString(),
        ends_at: endsAt.toISOString(),
        created_by: user?.id ?? null,
      })
      if (error) throw error
      setWheelFeedback(`تم إطلاق عجلة الحظ المباشرة! الفائز المحدد: ${chosen.full_name || chosen.phone} (لمدة ${durationSec} ثانية).`)
      await queryClient.invalidateQueries({ queryKey: ['admin', 'latest-lucky-wheel'] })
      await queryClient.invalidateQueries({ queryKey: ['live-lucky-wheel'] })
    } catch (err) {
      setWheelFeedback(err instanceof Error ? err.message : 'تعذر إطلاق السحب')
    } finally {
      setWheelBusy(false)
    }
  }

  async function handleArchiveWheel() {
    setWheelBusy(true)
    try {
      await supabase
        .from('lucky_wheel_draws')
        .update({ status: 'cancelled' })
        .in('status', ['spinning', 'finished'])
      await queryClient.invalidateQueries({ queryKey: ['admin', 'latest-lucky-wheel'] })
      await queryClient.invalidateQueries({ queryKey: ['live-lucky-wheel'] })
      setWheelFeedback('تم إخفاء عجلة الحظ من شاشات المستخدمين.')
    } finally {
      setWheelBusy(false)
    }
  }

  const zeroPriceCourses = courses.filter((c) => c.is_published && c.price_egp <= 0).length
  const missingBank = !bank?.vodafone_cash && !bank?.instapay && !bank?.account_number

  const missingAlerts: Array<{ text: string; to: string; cta: string }> = [
    ...(zeroPriceCourses > 0
      ? [{ text: `لديك ${zeroPriceCourses} دورة منشورة بسعر 0 ج.م تحتاج تحديد السعر`, to: '/admin/courses', cta: 'تعديل الأسعار' }]
      : []),
    ...(missingBank
      ? [{ text: 'بيانات التحويل البنكي / فودافون كاش / إنستاباي ما زالت فارغة', to: '/admin/settings', cta: 'إضافة البيانات' }]
      : []),
    ...(schedules.length === 0
      ? [{ text: 'جدول المواعيد الأسبوعي فارغ — أضف مواعيد الدورات ليظهر في حسابات الطلاب', to: '/admin/schedule', cta: 'إضافة مواعيد' }]
      : []),
    ...(products.length === 0
      ? [{ text: 'لا توجد منتجات رقمية مضافة بعد (مثل حساب Canva Pro)', to: '/admin/products', cta: 'إضافة منتج' }]
      : []),
    ...(exams.length === 0
      ? [{ text: 'لا توجد اختبارات أو شهادات مضافة بعد', to: '/admin/exams', cta: 'إضافة اختبار' }]
      : []),
  ]

  const summary = summarizeRevenue(entries)
  const items = revenueByItem(entries)

  function exportExcel() {
    downloadExcel(
      selectedMonth ? `ept-revenue-${selectedMonth}` : `ept-revenue-${range}`,
      ['المصدر', 'البند', 'المبلغ (ج.م)', 'الطريقة', 'الاسم', 'الهاتف', 'البريد', 'الرقم المحول منه', 'تاريخ الاعتماد'],
      entries.map((e) => [
        revenueSourceLabels[e.source] ?? e.source,
        e.installment_number ? `${e.item_title} (قسط ${e.installment_number})` : e.item_title || '—',
        Number(e.amount_egp) || 0,
        paymentMethodLabels[e.method] ?? e.method,
        e.payer_name || '—',
        e.payer_phone || '—',
        e.payer_email ?? '—',
        e.sender_number || '—',
        formatDateTimeAr(e.decided_at ?? e.submitted_at),
      ]),
      'إيرادات أكاديمية EPT',
    )
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">لوحة تحكم الإدارة</h1>
          <p className="text-xs text-navy-500">متابعة الطلبات المعلقة والإيرادات المعتمدة</p>
        </div>
        <div className="flex flex-wrap gap-2.5 pt-1">
          {[
            { to: '/admin/courses', label: 'الدورات', count: (counts?.enrollments ?? 0) + (counts?.payments ?? 0) },
            { to: '/admin/payments', label: 'مراجعة الدفع', count: counts?.payments ?? 0 },
            { to: '/admin/enrollments', label: 'طلبات التسجيل', count: counts?.enrollments ?? 0 },
            { to: '/admin/scholarship', label: 'المنحة الشاملة', count: (counts?.scholarships ?? 0) + pendingVipSubs },
            { to: '/admin/products', label: 'المنتجات', count: counts?.orders ?? 0 },
            { to: '/admin/content', label: 'الإعلانات والشرف', count: 0 },
            { to: '/admin/promo', label: 'الأكواد والإشعارات', count: 0 },
            { to: '/admin/exams', label: 'الامتحانات والشهادات', count: pendingCertReviews },
            { to: '/admin/schedule', label: 'جدول المواعيد', count: schedules.length === 0 ? 1 : 0 },
            { to: '/admin/community', label: 'المدربين والغرف', count: pendingRooms + pendingInstructors + pendingRoomTickets },
            { to: '/admin/settings', label: 'الإعدادات والمستخدمين', count: missingBank ? 1 : 0 },
            { to: '/admin/inbox', label: 'الإنبوكس', count: inboxTotalCount, icon: <Inbox className="h-3.5 w-3.5" /> },
            { to: '/admin/inbox#export-emails', label: 'تصدير الإيميلات (Google Play)', count: 0 },
          ].map((tab: { to: string; label: string; count: number; icon?: ReactNode }) => (
            <ButtonLink
              key={tab.to}
              to={tab.to}
              size="sm"
              variant="outline"
              className={
                tab.count > 0
                  ? 'relative border-2 border-rose-500 bg-rose-50 text-rose-900 hover:bg-rose-100'
                  : 'relative'
              }
            >
              {tab.icon}
              {tab.label}
              {tab.count > 0 && (
                <span className="absolute -top-2.5 -left-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1.5 text-[10px] font-extrabold text-white shadow-sm ring-2 ring-white animate-pulse">
                  {tab.count > 99 ? '+99' : tab.count}
                </span>
              )}
            </ButtonLink>
          ))}
        </div>
      </div>

      {/* Unread Student Support Messages & New Leads Alert */}
      {inboxTotalCount > 0 && (
        <Card className="border-rose-300 bg-rose-50/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-rose-950">
            <Bell className="h-5 w-5 animate-pulse text-rose-600" />
            <div>
              <p className="text-sm font-bold">
                لديك {inboxTotalCount > 99 ? '+99' : inboxTotalCount} إشعار جديد في الإنبوكس
                {unreadSupportCount > 0 && newLeadsCount > 0
                  ? ` (${unreadSupportCount} رسالة طلاب + ${newLeadsCount} استفسار دبلومة أطفال)`
                  : newLeadsCount > 0
                    ? ` (${newLeadsCount} استفسار ولي أمر جديد من دبلومة الأطفال)`
                    : ` (${unreadSupportCount} رسالة غير مقروءة من الطلاب)`}!
              </p>
              <p className="text-xs text-rose-800">
                يمكنك عرض اسم المرسل ورقم هاتفه والتواصل معه مباشرة من صندوق الرسائل والعملاء.
              </p>
            </div>
          </div>
          <ButtonLink to="/admin/inbox" size="sm" variant="gold">
            فتح الإنبوكس ({inboxTotalCount > 99 ? '+99' : inboxTotalCount})
          </ButtonLink>
        </Card>
      )}

      {/* Missing items / readiness alert */}
      {missingAlerts.length > 0 && (
        <Card className="border-amber-300 bg-amber-50/80 space-y-3">
          <div className="flex items-center gap-2 text-amber-900">
            <AlertCircle className="h-5 w-5 shrink-0 text-amber-600" />
            <h2 className="text-base font-bold">إشعارات وتنبيهات: حاجات ناقصة أو فاضية تحتاج إكمالها</h2>
          </div>
          <div className="space-y-2">
            {missingAlerts.map((alert) => (
              <div
                key={alert.text}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3.5 py-2.5 text-xs font-medium text-navy-900"
              >
                <span>{alert.text}</span>
                <ButtonLink to={alert.to} size="sm" variant="gold">
                  {alert.cta}
                </ButtonLink>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Priority 1: Urgent Action Queue */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-navy-900">أولوياتك الآن (طلبات ومهام تحتاج قرارك)</h2>
          <span className="rounded-xl bg-navy-900 px-3 py-1 text-xs font-bold text-gold-300">
            إجمالي الطلاب: {counts?.students ?? 0}
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'رسائل واستفسارات جديدة (الإنبوكس)', count: inboxTotalCount, to: '/admin/inbox', cta: 'فتح الإنبوكس' },
            { label: 'إيصالات دفع معلقة', count: counts?.payments ?? 0, to: '/admin/payments', cta: 'مراجعة الإيصالات' },
            { label: 'طلبات الدورات', count: counts?.enrollments ?? 0, to: '/admin/enrollments', cta: 'مراجعة الطلبات' },
            { label: 'تذاكر الغرف المدفوعة', count: pendingRoomTickets, to: '/admin/community', cta: 'مراجعة التذاكر' },
            { label: 'غرف بانتظار الاعتماد', count: pendingRooms, to: '/admin/community', cta: 'اعتماد الغرف' },
            { label: 'طلبات انضمام مدربين', count: pendingInstructors, to: '/admin/community', cta: 'مراجعة الطلبات' },
            { label: 'شهادات بانتظار المراجعة', count: pendingCertReviews, to: '/admin/exams', cta: 'مراجعة الشهادات' },
            { label: 'طلبات المنحة والـ VIP', count: (counts?.scholarships ?? 0) + pendingVipSubs, to: '/admin/scholarship', cta: 'مراجعة الطلبات' },
            { label: 'طلبات المنتجات والملازم', count: counts?.orders ?? 0, to: '/admin/products', cta: 'مراجعة الطلبات' },
            { label: 'صور تثبيت Google Play (+50 نقطة)', count: pendingPlayClaims, to: '#play-claims', cta: 'مراجعة الصور' },
          ].map((item) => {
            const urgent = item.count > 0
            return (
              <Card
                key={item.label}
                className={`flex flex-col justify-between gap-2 transition ${
                  urgent ? 'border-2 border-rose-400 bg-rose-50/60 shadow-sm' : 'border-navy-100 opacity-85'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-navy-700">{item.label}</p>
                  {urgent && (
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-600 animate-ping" />
                  )}
                </div>
                <p className={`text-2xl font-extrabold ${urgent ? 'text-rose-700' : 'text-navy-950'}`}>
                  {item.count}
                </p>
                <ButtonLink to={item.to} size="sm" variant={urgent ? 'gold' : 'ghost'} className="w-fit px-2">
                  {item.cta} ←
                </ButtonLink>
              </Card>
            )
          })}
        </div>
      </section>

      {/* Revenue section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-xl font-bold text-navy-900">تقرير الإيرادات المعتمدة</h2>
          <div className="flex flex-wrap items-end gap-2">
            <Select
              label="الفترة"
              value={range}
              onChange={(e) => {
                setRange(e.target.value as RevenueRange)
                setSelectedMonth('')
              }}
              options={Object.entries(revenueRangeLabels).map(([value, label]) => ({ value, label }))}
              className="w-36"
            />
            <Input
              label="أو اختر شهراً معيناً"
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              dir="ltr"
              className="w-44"
            />
            {selectedMonth && (
              <Button size="sm" variant="outline" onClick={() => setSelectedMonth('')}>
                إلغاء الشهر
              </Button>
            )}
            <Button size="md" variant="gold" onClick={exportExcel} disabled={entries.length === 0}>
              <Download className="h-4 w-4" />
              تصدير Excel
            </Button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Card tone="gold" className="space-y-1">
            <p className="text-xs text-navy-700">
              الإجمالي ({selectedMonth || revenueRangeLabels[range]})
            </p>
            <p className="text-2xl font-bold text-navy-950">{formatEgp(summary.total)}</p>
            <p className="text-xs text-navy-600">{summary.count} عملية</p>
          </Card>
          <Card className="space-y-1">
            <p className="text-xs text-navy-500">الكورسات</p>
            <p className="text-xl font-bold text-navy-950">{formatEgp(summary.bySource.course.total)}</p>
            <p className="text-xs text-navy-400">{summary.bySource.course.count} عملية</p>
          </Card>
          <Card className="space-y-1">
            <p className="text-xs text-navy-500">المنحة الشاملة</p>
            <p className="text-xl font-bold text-navy-950">{formatEgp(summary.bySource.scholarship.total)}</p>
            <p className="text-xs text-navy-400">{summary.bySource.scholarship.count} عملية</p>
          </Card>
          <Card className="space-y-1">
            <p className="text-xs text-navy-500">المنتجات الرقمية</p>
            <p className="text-xl font-bold text-navy-950">{formatEgp(summary.bySource.product.total)}</p>
            <p className="text-xs text-navy-400">{summary.bySource.product.count} عملية</p>
          </Card>
          <Card className="space-y-1">
            <p className="text-xs text-navy-500">الشهادات</p>
            <p className="text-xl font-bold text-navy-950">{formatEgp(summary.bySource.certificate.total)}</p>
            <p className="text-xs text-navy-400">{summary.bySource.certificate.count} عملية</p>
          </Card>
        </div>

        {items.length > 0 && (
          <Card className="space-y-3">
            <h3 className="text-sm font-bold text-navy-900">التحصيل حسب كل بند</h3>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between rounded-xl bg-navy-50/70 px-3 py-2 text-xs">
                  <span className="font-medium text-navy-900 truncate">
                    {revenueSourceLabels[item.source]} — {item.title} ({item.count})
                  </span>
                  <strong className="text-navy-950 shrink-0">{formatEgp(item.total)}</strong>
                </div>
              ))}
            </div>
          </Card>
        )}

        {isLoading ? (
          <p className="text-sm text-navy-500">جاري تحميل الإيرادات...</p>
        ) : entries.length === 0 ? (
          <EmptyState title="لا توجد إيرادات معتمدة في هذه الفترة" />
        ) : (
          <Table<RevenueEntry>
            data={entries}
            getRowKey={(r) => `${r.source}-${r.id}`}
            columns={[
              { key: 'source', header: 'المصدر', render: (r) => revenueSourceLabels[r.source] },
              {
                key: 'item',
                header: 'البند',
                render: (r) =>
                  r.installment_number ? `${r.item_title} (قسط ${r.installment_number})` : r.item_title,
              },
              { key: 'payer', header: 'الدافع', render: (r) => r.payer_name },
              { key: 'amount', header: 'المبلغ', render: (r) => formatEgp(r.amount_egp) },
              { key: 'method', header: 'الطريقة', render: (r) => paymentMethodLabels[r.method] },
              { key: 'sender', header: 'المحول منه', render: (r) => <span dir="ltr">{r.sender_number || '—'}</span> },
              { key: 'date', header: 'تاريخ الاعتماد', render: (r) => formatDateTimeAr(r.decided_at) },
              {
                key: 'contact',
                header: 'تواصل',
                render: (r) => {
                  const phone = r.payer_phone || r.sender_number
                  const wa = phone
                    ? whatsappLink(phone, `مرحباً ${r.payer_name}، بخصوص (${r.item_title || revenueSourceLabels[r.source]}) في أكاديمية EPT.`)
                    : null
                  const matchedProfile = profiles.find(
                    (p) =>
                      (r.payer_phone && p.phone === r.payer_phone) ||
                      (r.payer_name && p.full_name.trim() === r.payer_name.trim()),
                  )
                  return (
                    <div className="flex flex-wrap gap-1.5">
                      {matchedProfile && (
                        <Button
                          size="sm"
                          variant="gold"
                          onClick={() => {
                            setChatTarget({
                              studentId: matchedProfile.id,
                              name: r.payer_name,
                              item: r.item_title || revenueSourceLabels[r.source],
                            })
                            setChatBody('')
                            setChatSent('')
                          }}
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          شات
                        </Button>
                      )}
                      {wa && (
                        <a
                          href={wa}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-8 items-center gap-1 rounded-xl bg-emerald-600 px-2.5 text-xs font-bold text-white hover:bg-emerald-500"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          واتساب
                        </a>
                      )}
                    </div>
                  )
                },
              },
              {
                key: 'actions',
                header: 'حذف',
                render: (r) => (
                  <Button
                    size="sm"
                    variant="danger"
                    loading={deleteRevenue.isPending}
                    onClick={() => {
                      if (window.confirm(`هل تريد حذف هذه العملية (${r.item_title || revenueSourceLabels[r.source]} - ${formatEgp(r.amount_egp)}) من الحسابات؟`)) {
                        deleteRevenue.mutate({ id: r.id, source: r.source })
                      }
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    حذف
                  </Button>
                ),
              },
            ]}
          />
        )}
      </section>

      {chatTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs"
          onClick={() => setChatTarget(null)}
        >
          <div
            className="w-full max-w-md space-y-4 rounded-3xl border border-navy-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-navy-950">مراسلة {chatTarget.name}</h3>
              <button
                type="button"
                onClick={() => setChatTarget(null)}
                className="rounded-xl px-2 py-1 text-xs font-bold text-navy-500 hover:bg-navy-100"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-navy-500">بخصوص: {chatTarget.item}</p>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!user || !chatBody.trim()) return
                await sendReply.mutateAsync({
                  adminId: user.id,
                  studentId: chatTarget.studentId,
                  body: chatBody.trim(),
                })
                setChatBody('')
                setChatSent('تم إرسال الرسالة للطالب في شات الموقع وإشعاره بنجاح ✓')
              }}
              className="space-y-3"
            >
              <Textarea
                label="نص الرسالة (يمكنك وضع روابط واتساب / تليجرام / بيانات الحساب)"
                rows={3}
                required
                value={chatBody}
                onChange={(e) => setChatBody(e.target.value)}
              />
              {chatSent && <p className="rounded-xl bg-emerald-50 p-2.5 text-xs font-bold text-emerald-800">{chatSent}</p>}
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setChatTarget(null)}>
                  إغلاق
                </Button>
                <Button type="submit" variant="gold" loading={sendReply.isPending}>
                  إرسال في الشات
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Google Play Install Claims (+50 pts) & Live Cloud AI Lucky Wheel */}
      <section id="play-claims" className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 border-2 border-gold-300/60">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-gold-600" />
              <h2 className="text-base font-bold text-navy-900">مراجعة صور تثبيت التطبيق من Google Play (+50 نقطة)</h2>
            </div>
            {pendingPlayClaims > 0 && (
              <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-xs font-extrabold text-white">
                {pendingPlayClaims} معلق
              </span>
            )}
          </div>
          {playClaims.length === 0 ? (
            <p className="text-xs text-navy-500">لا توجد طلبات تثبيت من Google Play حتى الآن.</p>
          ) : (
            <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
              {playClaims.map((claim) => {
                const student = profiles.find((p) => p.id === claim.student_id)
                return (
                <div
                  key={claim.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3 text-xs ${
                    claim.status === 'pending'
                      ? 'border-amber-300 bg-amber-50/70'
                      : claim.status === 'approved'
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : 'border-rose-200 bg-rose-50/50'
                  }`}
                >
                  <div className="space-y-0.5">
                    <p className="font-bold text-navy-950">{student?.full_name || student?.phone || 'طالب'}</p>
                    {student?.phone && (
                      <p className="text-[11px] text-navy-500" dir="ltr">
                        {student.phone}
                      </p>
                    )}
                    <p className="text-[11px] text-navy-600">{formatDateTimeAr(claim.created_at)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void openReceipt(claim.screenshot_path)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      معاينة الصورة
                    </Button>
                    {claim.status === 'pending' ? (
                      <>
                        <Button
                          size="sm"
                          variant="gold"
                          loading={claimBusyId === claim.id}
                          onClick={() => handleDecidePlayClaim(claim, true)}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          اعتماد (+50 نقطة)
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          loading={claimBusyId === claim.id}
                          onClick={() => handleDecidePlayClaim(claim, false)}
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          رفض
                        </Button>
                      </>
                    ) : (
                      <span
                        className={`rounded-lg px-2 py-1 text-[11px] font-bold ${
                          claim.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {claim.status === 'approved' ? 'معتمد (+50 نقطة)' : 'مرفوض'}
                      </span>
                    )}
                  </div>
                </div>
                )
              })}
            </div>
          )}
        </Card>

        <Card className="space-y-4 border-2 border-navy-200">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-gold-600" />
              <h2 className="text-base font-bold text-navy-900">عجلة الحظ المباشرة (سحب Cloud AI)</h2>
            </div>
            {latestWheelDraw && (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                آخر سحب: {latestWheelDraw.winner_name}
              </span>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="عنوان السحب المباشر"
              value={wheelTitle}
              onChange={(e) => setWheelTitle(e.target.value)}
            />
            <Input
              label="الجائزة المعروضة"
              value={wheelPrize}
              onChange={(e) => setWheelPrize(e.target.value)}
            />
            <Input
              label="مدة دوران العجلة (بالثواني)"
              type="number"
              min={5}
              max={300}
              dir="ltr"
              value={wheelDuration}
              onChange={(e) => setWheelDuration(e.target.value)}
            />
            <Select
              label="طريقة اختيار الفائز"
              value={wheelWinnerMode}
              onChange={(e) => setWheelWinnerMode(e.target.value as 'weighted' | 'manual')}
              options={[
                { value: 'weighted', label: 'عشوائي موزون (الأعلى نقاطاً فرصته أكبر)' },
                { value: 'manual', label: 'تحديد الفائز مسبقاً (يظهر كسحب مباشر)' },
              ]}
            />
          </div>
          {wheelWinnerMode === 'manual' && (
            <Select
              label="اختر الطالب الفائز (من القائمة أو بالإيميل)"
              value={wheelManualWinnerId}
              onChange={(e) => setWheelManualWinnerId(e.target.value)}
              options={[
                { value: '', label: '— اختر الطالب الفائز —' },
                ...profiles
                  .filter((p) => p.role === 'student')
                  .map((p) => ({
                    value: p.id,
                    label: `${p.full_name || 'طالب'} (${p.phone || 'بدون هاتف'}) — ${p.points ?? 0} نقطة`,
                  })),
              ]}
            />
          )}
          {wheelFeedback && (
            <p className="rounded-xl bg-emerald-50 p-2.5 text-xs font-bold text-emerald-800">{wheelFeedback}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="gold" loading={wheelBusy} onClick={handleStartLiveWheel}>
              <Sparkles className="h-4 w-4" />
              بدء السحب المباشر الآن أمام الجميع
            </Button>
            {latestWheelDraw && (
              <Button variant="outline" loading={wheelBusy} onClick={handleArchiveWheel}>
                إخفاء السحب الحالي من الموقع
              </Button>
            )}
          </div>
        </Card>
      </section>
    </div>
  )
}
