import { useMemo, useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Copy, Download, Eye, KeyRound, Sparkles, Users, Wand2, X } from 'lucide-react'
import { AdminUserInspectorModal } from '@/components/AdminUserInspectorModal'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { Checkbox, Input, Select, Textarea } from '@/components/ui/Input'
import { Table } from '@/components/ui/Table'
import { useAuth } from '@/features/auth/useAuth'
import { useCourses } from '@/features/courses/useCourses'
import { useAllNoticesAdmin, useCreateNotice, useDeleteNotice, useUpdateNotice } from '@/features/notices/useNotices'
import { useAllProfiles } from '@/features/profile/useProfile'
import { useDeletePromoCode, usePromoCodesAdmin, useSavePromoCode } from '@/features/promo/usePromoCodes'
import { downloadExcel } from '@/lib/csv'
import { educationStageLabels, gradeLabel, gradesPerStage, occupationLabels } from '@/lib/labels'
import { supabase } from '@/lib/supabase'
import { formatDateAr, formatDateTimeAr, formatEgp, fromDateTimeLocal, getErrorMessage, whatsappLink } from '@/lib/utils'
import type { DiscountType, EducationStage, NoticeTargetKind, PaymentStatus, Profile, PromoCode, PromoTarget } from '@/types/db'

interface PromoSignupAccount {
  id: string
  full_name: string
  phone: string
  created_at: string
  signup_promo_code: string | null
}

interface PromoUsageRow {
  id: string
  kind: 'payment' | 'order'
  studentId: string | null
  name: string
  phone: string
  itemTitle: string
  amountEgp: number
  discountEgp: number
  status: PaymentStatus
  createdAt: string
}

interface PromoTrackingStats {
  signedUpAccounts: PromoSignupAccount[]
  usages: PromoUsageRow[]
  approvedCount: number
  pendingCount: number
  approvedTotalEgp: number
  totalUniquePeople: number
}

export function AdminPromoAndNoticesPage() {
  const { user, isAdmin } = useAuth()
  const { data: promos = [] } = usePromoCodesAdmin()
  const { data: notices = [] } = useAllNoticesAdmin()
  const { data: courses = [] } = useCourses(true)
  const { data: allProfiles = [] } = useAllProfiles(isAdmin)

  const savePromo = useSavePromoCode()
  const deletePromo = useDeletePromoCode()
  const createNotice = useCreateNotice()
  const updateNotice = useUpdateNotice()
  const deleteNotice = useDeleteNotice()

  const [copiedPromoId, setCopiedPromoId] = useState<string | null>(null)
  const [activePromoReport, setActivePromoReport] = useState<PromoCode | null>(null)
  const [inspectedUser, setInspectedUser] = useState<Profile | null>(null)

  const { data: promoTrackingMap = {} } = useQuery({
    queryKey: ['admin', 'promo-tracking-details'],
    enabled: isAdmin,
    queryFn: async (): Promise<Record<string, PromoTrackingStats>> => {
      const [{ data: signupRows }, { data: payRows }, { data: ordRows }] = await Promise.all([
        supabase
          .from('profiles')
          .select('id, full_name, phone, created_at, signup_promo_code_id, signup_promo_code')
          .not('signup_promo_code_id', 'is', null)
          .order('created_at', { ascending: false }),
        supabase
          .from('payments')
          .select('id, student_id, promo_code_id, amount_egp, discount_egp, status, purpose, submitted_at, courses(title_ar), profiles!payments_student_id_fkey(id, full_name, phone)')
          .not('promo_code_id', 'is', null)
          .order('submitted_at', { ascending: false }),
        supabase
          .from('product_orders')
          .select('id, student_id, buyer_name, buyer_phone, promo_code_id, amount_egp, discount_egp, status, submitted_at, products(title_ar)')
          .not('promo_code_id', 'is', null)
          .order('submitted_at', { ascending: false }),
      ])

      const ensure = (map: Record<string, PromoTrackingStats>, pid: string) => {
        if (!map[pid]) {
          map[pid] = {
            signedUpAccounts: [],
            usages: [],
            approvedCount: 0,
            pendingCount: 0,
            approvedTotalEgp: 0,
            totalUniquePeople: 0,
          }
        }
        return map[pid]
      }

      const map: Record<string, PromoTrackingStats> = {}
      const uniqueSets: Record<string, Set<string>> = {}
      const addUnique = (pid: string, key: string) => {
        if (!uniqueSets[pid]) uniqueSets[pid] = new Set()
        uniqueSets[pid].add(key)
      }

      for (const s of (signupRows ?? []) as unknown as Array<PromoSignupAccount & { signup_promo_code_id: string | null }>) {
        const pid = s.signup_promo_code_id
        if (!pid) continue
        ensure(map, pid).signedUpAccounts.push({
          id: s.id,
          full_name: s.full_name,
          phone: s.phone,
          created_at: s.created_at,
          signup_promo_code: s.signup_promo_code,
        })
        addUnique(pid, s.id)
      }

      for (const p of (payRows ?? []) as unknown as Array<{
        id: string
        student_id: string
        promo_code_id: string | null
        amount_egp: number
        discount_egp: number
        status: PaymentStatus
        purpose: string
        submitted_at: string
        courses?: { title_ar: string } | null
        profiles?: { id: string; full_name: string; phone: string } | null
      }>) {
        const pid = p.promo_code_id
        if (!pid) continue
        const bucket = ensure(map, pid)
        const amt = Number(p.amount_egp) || 0
        bucket.usages.push({
          id: p.id,
          kind: 'payment',
          studentId: p.student_id,
          name: p.profiles?.full_name || 'طالب',
          phone: p.profiles?.phone || '',
          itemTitle: p.courses?.title_ar || (p.purpose === 'scholarship' ? 'المنحة الشاملة' : 'رسوم شهادة'),
          amountEgp: amt,
          discountEgp: Number(p.discount_egp) || 0,
          status: p.status,
          createdAt: p.submitted_at,
        })
        if (p.status === 'approved') {
          bucket.approvedCount += 1
          bucket.approvedTotalEgp += amt
        } else if (p.status === 'pending') {
          bucket.pendingCount += 1
        }
        addUnique(pid, p.student_id)
      }

      for (const o of (ordRows ?? []) as unknown as Array<{
        id: string
        student_id: string | null
        buyer_name: string
        buyer_phone: string
        promo_code_id: string | null
        amount_egp: number
        discount_egp: number
        status: PaymentStatus
        submitted_at: string
        products?: { title_ar: string } | null
      }>) {
        const pid = o.promo_code_id
        if (!pid) continue
        const bucket = ensure(map, pid)
        const amt = Number(o.amount_egp) || 0
        bucket.usages.push({
          id: o.id,
          kind: 'order',
          studentId: o.student_id,
          name: o.buyer_name || 'مشتري',
          phone: o.buyer_phone || '',
          itemTitle: o.products?.title_ar || 'منتج رقمي',
          amountEgp: amt,
          discountEgp: Number(o.discount_egp) || 0,
          status: o.status,
          createdAt: o.submitted_at,
        })
        if (o.status === 'approved') {
          bucket.approvedCount += 1
          bucket.approvedTotalEgp += amt
        } else if (o.status === 'pending') {
          bucket.pendingCount += 1
        }
        addUnique(pid, o.student_id || o.buyer_phone || o.id)
      }

      for (const pid of Object.keys(map)) {
        map[pid].totalUniquePeople = uniqueSets[pid]?.size ?? 0
      }

      return map
    },
  })

  const totalPendingCommission = useMemo(
    () =>
      promos.reduce((sum, p) => {
        const st = promoTrackingMap[p.id]
        if (!st || !p.commission_percent) return sum
        return sum + (st.approvedTotalEgp * Number(p.commission_percent)) / 100
      }, 0),
    [promos, promoTrackingMap],
  )

  function copyPromoSignupLink(promo: PromoCode) {
    const link = `${window.location.origin}/signup?promo=${promo.code}`
    navigator.clipboard?.writeText(link).catch(() => {})
    setCopiedPromoId(promo.id)
    setTimeout(() => setCopiedPromoId((curr) => (curr === promo.id ? null : curr)), 2200)
  }

  function exportPromoReportExcel(promo: PromoCode) {
    const stats = promoTrackingMap[promo.id]
    if (!stats) return
    const rows: Array<Array<string | number>> = [
      ...stats.signedUpAccounts.map((s) => [
        'حساب مسجل بالكود',
        s.full_name || '—',
        s.phone || '—',
        'تسجيل حساب جديد',
        0,
        0,
        'مسجل',
        formatDateTimeAr(s.created_at),
      ]),
      ...stats.usages.map((u) => [
        u.kind === 'payment' ? 'دفع دورة / منحة' : 'شراء منتج',
        u.name,
        u.phone || '—',
        u.itemTitle,
        u.amountEgp,
        u.discountEgp,
        u.status === 'approved' ? 'معتمد' : u.status === 'rejected' ? 'مرفوض' : 'قيد المراجعة',
        formatDateTimeAr(u.createdAt),
      ]),
    ]
    downloadExcel(
      `ept-promo-${promo.code}`,
      ['النوع', 'الاسم', 'الهاتف', 'البند', 'المبلغ المدفوع (ج.م)', 'الخصم (ج.م)', 'الحالة', 'التاريخ'],
      rows,
      `تقرير كود ${promo.code}`,
    )
  }

  // Promo form
  const [code, setCode] = useState('')
  const [affiliateName, setAffiliateName] = useState('')
  const [affiliatePhone, setAffiliatePhone] = useState('')
  const [commissionPercent, setCommissionPercent] = useState('10')
  const [discountType, setDiscountType] = useState<DiscountType>('percent')
  const [discountValue, setDiscountValue] = useState('10')
  const [appliesTo, setAppliesTo] = useState<PromoTarget>('all')
  const [promoTargetCourseId, setPromoTargetCourseId] = useState('')
  const [maxUses, setMaxUses] = useState('')
  const [expiresAt, setExpiresAt] = useState('')
  const [promoActive, setPromoActive] = useState(true)
  const [promoErr, setPromoErr] = useState('')
  const [copiedEventLinkId, setCopiedEventLinkId] = useState<string | null>(null)

  function generateLeaderCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    let rand = ''
    for (let i = 0; i < 4; i++) {
      rand += chars[Math.floor(Math.random() * chars.length)]
    }
    setCode(`EPT-${rand}`)
  }

  function copyPromoEventLink(promo: PromoCode) {
    if (!promo.target_course_id) return
    const link = `${window.location.origin}/courses/${promo.target_course_id}?promo=${promo.code}`
    navigator.clipboard?.writeText(link).catch(() => {})
    setCopiedEventLinkId(promo.id)
    setTimeout(() => setCopiedEventLinkId((curr) => (curr === promo.id ? null : curr)), 2200)
  }

  // Notice form
  const [noticeTitle, setNoticeTitle] = useState('')
  const [noticeBody, setNoticeBody] = useState('')
  const [waGroupUrl, setWaGroupUrl] = useState('')
  const [targetKind, setTargetKind] = useState<NoticeTargetKind>(isAdmin ? 'all' : 'course')
  const [targetCourseId, setTargetCourseId] = useState('')
  const [targetOccupation, setTargetOccupation] = useState('school_student')
  const [targetStage, setTargetStage] = useState<EducationStage | ''>('')
  const [targetGrade, setTargetGrade] = useState('')
  const [noticeDurationMode, setNoticeDurationMode] = useState<'timer' | 'pinned'>('timer')
  const [noticeHours, setNoticeHours] = useState('48')
  const [noticeEndsAt, setNoticeEndsAt] = useState('')
  const [editNoticeHoursMap, setEditNoticeHoursMap] = useState<Record<string, string>>({})

  async function handleAddPromo(e: FormEvent) {
    e.preventDefault()
    setPromoErr('')
    try {
      await savePromo.mutateAsync({
        code: code.trim().toUpperCase(),
        affiliate_name: affiliateName.trim(),
        affiliate_phone: affiliatePhone.trim(),
        commission_percent: Number(commissionPercent) || 0,
        discount_type: discountType,
        discount_value: Number(discountValue) || 0,
        applies_to: appliesTo,
        target_course_id: promoTargetCourseId || null,
        max_uses: maxUses ? Number(maxUses) : null,
        expires_at: fromDateTimeLocal(expiresAt),
        is_active: promoActive,
      })
      setCode('')
      setAffiliateName('')
      setAffiliatePhone('')
      setPromoTargetCourseId('')
      setMaxUses('')
      setExpiresAt('')
    } catch (err) {
      setPromoErr(getErrorMessage(err, 'تعذر حفظ الكود'))
    }
  }

  async function handleAddNotice(e: FormEvent) {
    e.preventDefault()
    const effectiveTargetKind: NoticeTargetKind = isAdmin ? targetKind : 'course'
    const computedEndsAt =
      noticeDurationMode === 'pinned'
        ? null
        : noticeHours.trim() !== '' && Number(noticeHours) > 0
          ? new Date(Date.now() + Number(noticeHours) * 3600 * 1000).toISOString()
          : noticeEndsAt
            ? fromDateTimeLocal(noticeEndsAt)
            : new Date(Date.now() + 24 * 3600 * 1000).toISOString()
    await createNotice.mutateAsync({
      title_ar: noticeTitle.trim(),
      body_ar: noticeBody.trim(),
      whatsapp_group_url: waGroupUrl.trim(),
      target_kind: effectiveTargetKind,
      target_course_id: effectiveTargetKind === 'course' ? targetCourseId || null : null,
      target_occupation: effectiveTargetKind === 'occupation' ? targetOccupation : null,
      target_stage: effectiveTargetKind === 'occupation' && targetOccupation === 'school_student' && targetStage ? targetStage : null,
      target_grade: effectiveTargetKind === 'occupation' && targetGrade ? Number(targetGrade) : null,
      ends_at: computedEndsAt,
      created_by: user?.id ?? null,
    })
    setNoticeTitle('')
    setNoticeBody('')
    setNoticeHours('')
    setNoticeEndsAt('')
    setWaGroupUrl('')
  }

  return (
    <div className="space-y-10">
      <h1 className="text-2xl font-bold text-navy-900">
        {isAdmin ? 'أكواد الخصم والمسوّقين + إشعارات الفئات' : 'إرسال إشعارات لطلبة الدورات'}
      </h1>

      {/* Promo Codes (Admin Only) */}
      {isAdmin && (
      <CollapsibleSection
        title="أكواد الخصم ومتابعة المسوّقين"
        subtitle="إنشاء وإدارة أكواد الخصم ونسب المسوقين"
        badge={promos.length}
        defaultOpen={false}
      >
        <div className="space-y-5">
        <form onSubmit={handleAddPromo} className="space-y-4 rounded-xl bg-navy-50/50 p-4">
          <div className="space-y-2 rounded-xl border border-gold-300 bg-gold-50/70 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                size="sm"
                variant="gold"
                onClick={() => {
                  setDiscountType('fixed')
                  setDiscountValue('150')
                  setAppliesTo('course')
                  setPromoActive(true)
                }}
              >
                <Sparkles className="h-4 w-4" />
                قالب جاهز: عرض 350 بدل 500 (خصم 150 ج.م على الكورسات)
              </Button>
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={() => {
                  const eventCourse = courses.find(
                    (c) => c.id === '98e31344-753e-46bc-a902-b1b31d0aad31' || c.require_invite_code,
                  )
                  if (eventCourse) setPromoTargetCourseId(eventCourse.id)
                  setAppliesTo('course')
                  setDiscountType('fixed')
                  setDiscountValue('150')
                  setPromoActive(true)
                  if (!code.trim()) generateLeaderCode()
                }}
              >
                <KeyRound className="h-4 w-4" />
                قالب كود دعوة ليدر للحدث الخاص (حصري للحدث فقط)
              </Button>
            </div>
            <p className="text-[11px] leading-relaxed text-navy-800">
              لإنشاء كود خاص بكل ليدر/مسوّق للحدث الخاص فقط: اضغط زر <strong>«قالب كود دعوة ليدر للحدث الخاص»</strong> (أو اختر الدورة من خانة «مخصص لحدث / دورة محددة»)، واكتب اسم الليدر ورقمه واضغط <strong>إنشاء الكود</strong>. الكود لن يعمل على أي دورة أخرى، ويمكنك نسخ رابط الحدث المباشر بالكود أو رابط التسجيل ومتابعة كل الحسابات والمشتركين.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Input label="الكود (إنجليزي)" required placeholder="EPT-AB12" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} dir="ltr" />
              <button
                type="button"
                onClick={generateLeaderCode}
                className="inline-flex items-center gap-1 rounded-lg border border-navy-200 bg-white px-2.5 py-1 text-[11px] font-bold text-navy-800 hover:border-gold-400 hover:bg-gold-50"
              >
                <Wand2 className="h-3 w-3 text-gold-600" />
                توليد كود تلقائي
              </button>
            </div>
            <Input label="اسم المسوّق / الشخص" placeholder="مثال: أحمد محمد" value={affiliateName} onChange={(e) => setAffiliateName(e.target.value)} />
            <Input label="هاتف المسوّق" value={affiliatePhone} onChange={(e) => setAffiliatePhone(e.target.value)} dir="ltr" />
            <Select
              label="نوع الخصم"
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as DiscountType)}
              options={[
                { value: 'percent', label: 'نسبة مئوية (%)' },
                { value: 'fixed', label: 'مبلغ ثابت (ج.م)' },
              ]}
            />
            <Input label="قيمة الخصم" type="number" min="0" step="0.01" value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} dir="ltr" />
            <Input label="نسبة عمولة المسوّق (%)" type="number" min="0" max="100" value={commissionPercent} onChange={(e) => setCommissionPercent(e.target.value)} dir="ltr" />
            <Select
              label="يسري على"
              value={appliesTo}
              onChange={(e) => setAppliesTo(e.target.value as PromoTarget)}
              options={[
                { value: 'all', label: 'الكل' },
                { value: 'course', label: 'الكورسات فقط' },
                { value: 'product', label: 'المنتجات الرقمية فقط' },
                { value: 'scholarship', label: 'المنحة الشاملة فقط' },
              ]}
            />
            <Select
              label="مخصص لحدث / دورة محددة (اختياري)"
              value={promoTargetCourseId}
              onChange={(e) => {
                const next = e.target.value
                setPromoTargetCourseId(next)
                if (next) setAppliesTo('course')
              }}
              options={[
                { value: '', label: 'غير مقيد (كل الدورات/الأقسام حسب الاختيار)' },
                ...courses.map((c) => ({
                  value: c.id,
                  label: c.require_invite_code ? `🔑 ${c.title_ar} (يشترط كود دعوة)` : c.title_ar,
                })),
              ]}
            />
            <Input label="حد الاستخدام (اختياري)" type="number" min="1" value={maxUses} onChange={(e) => setMaxUses(e.target.value)} dir="ltr" />
            <Input label="ينتهي في (اختياري)" type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} dir="ltr" />
          </div>
          <Checkbox label="كود نشط" checked={promoActive} onChange={(e) => setPromoActive(e.target.checked)} />
          {promoErr && <p className="text-sm text-rose-600">{promoErr}</p>}
          <Button type="submit" variant="gold" loading={savePromo.isPending}>إنشاء الكود</Button>
        </form>

        {promos.length > 0 && (
          <Table<PromoCode>
            data={promos}
            getRowKey={(r) => r.id}
            columns={[
              {
                key: 'code',
                header: 'الكود ورابط المسوّق',
                render: (r) => {
                  const targetCourse = r.target_course_id
                    ? courses.find((c) => c.id === r.target_course_id)
                    : null
                  return (
                  <div className="space-y-1.5">
                    <strong dir="ltr" className="block text-sm text-navy-950">{r.code}</strong>
                    {r.target_course_id && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-300 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                        <KeyRound className="h-3 w-3 shrink-0" />
                        خاص بـ: {targetCourse?.title_ar ?? 'دورة محددة'}
                      </span>
                    )}
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        onClick={() => copyPromoSignupLink(r)}
                        className="inline-flex items-center gap-1 rounded-lg border border-navy-200 bg-white px-2 py-1 text-[11px] font-bold text-navy-800 transition hover:border-gold-400 hover:bg-gold-50"
                      >
                        <Copy className="h-3 w-3 text-gold-600" />
                        {copiedPromoId === r.id ? 'تم النسخ ✓' : 'نسخ رابط التسجيل'}
                      </button>
                      {r.target_course_id && (
                        <button
                          type="button"
                          onClick={() => copyPromoEventLink(r)}
                          className="inline-flex items-center gap-1 rounded-lg border border-gold-300 bg-gold-50 px-2 py-1 text-[11px] font-bold text-navy-900 transition hover:bg-gold-100"
                        >
                          <Copy className="h-3 w-3 text-navy-900" />
                          {copiedEventLinkId === r.id ? 'تم النسخ ✓' : 'نسخ رابط الحدث بالكود'}
                        </button>
                      )}
                    </div>
                  </div>
                  )
                },
              },
              {
                key: 'affiliate',
                header: 'المسوّق',
                render: (r) => (
                  <div className="text-xs">
                    <p className="font-bold text-navy-900">{r.affiliate_name || 'عام'}</p>
                    {r.affiliate_phone && <p dir="ltr">{r.affiliate_phone}</p>}
                  </div>
                ),
              },
              {
                key: 'discount',
                header: 'الخصم',
                render: (r) => (r.discount_type === 'percent' ? `${r.discount_value}%` : formatEgp(r.discount_value)),
              },
              {
                key: 'uses',
                header: 'الحسابات والمشتركون',
                render: (r) => {
                  const st = promoTrackingMap[r.id]
                  const signedCount = st?.signedUpAccounts.length ?? 0
                  const approvedCount = st?.approvedCount ?? 0
                  const pendingCount = st?.pendingCount ?? 0
                  const totalEgp = st?.approvedTotalEgp ?? 0
                  return (
                    <div className="text-xs space-y-0.5">
                      <p className="font-bold text-navy-900">
                        حسابات مسجلة بالكود: <span className="text-gold-700">{signedCount}</span>
                      </p>
                      <p className="font-semibold text-navy-800">
                        اشتراكات/مدفوعات: {approvedCount} معتمد
                        {pendingCount > 0 ? ` • ${pendingCount} قيد المراجعة` : ''}
                      </p>
                      <p className="text-navy-500">المبيعات المعتمدة: {formatEgp(totalEgp)}</p>
                    </div>
                  )
                },
              },
              {
                key: 'comm',
                header: 'نسبة ومستحق المسوّق',
                render: (r) => {
                  const totalEgp = promoTrackingMap[r.id]?.approvedTotalEgp ?? 0
                  const due = (totalEgp * Number(r.commission_percent || 0)) / 100
                  return (
                    <div className="text-xs">
                      <p className="font-bold text-navy-900">{r.commission_percent}%</p>
                      <p className="font-bold text-emerald-700">{formatEgp(due)}</p>
                    </div>
                  )
                },
              },
              {
                key: 'status',
                header: 'الحالة',
                render: (r) => <StatusBadge status={r.is_active ? 'approved' : 'cancelled'} label={r.is_active ? 'نشط' : 'متوقف'} />,
              },
              {
                key: 'del',
                header: 'إدارة',
                render: (r) => {
                  const st = promoTrackingMap[r.id]
                  const peopleCount = (st?.signedUpAccounts.length ?? 0) + (st?.usages.length ?? 0)
                  return (
                    <div className="flex flex-wrap gap-1.5">
                      <Button size="sm" variant="gold" onClick={() => setActivePromoReport(r)}>
                        <Users className="h-3.5 w-3.5" />
                        عرض الأشخاص ({peopleCount})
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          savePromo.mutate({
                            id: r.id,
                            code: r.code,
                            is_active: !r.is_active,
                          })
                        }
                      >
                        {r.is_active ? 'إيقاف' : 'تفعيل'}
                      </Button>
                      <Button size="sm" variant="danger" onClick={() => deletePromo.mutate(r.id)}>
                        حذف
                      </Button>
                    </div>
                  )
                },
              },
            ]}
          />
        )}
        {promos.length > 0 && (
          <p className="text-xs font-bold text-navy-700">
            إجمالي عمولات المدرسين والمسوقين المستحقة (من المدفوعات المعتمدة):{' '}
            <span className="text-emerald-700">{formatEgp(totalPendingCommission)}</span>
          </p>
        )}
        </div>
      </CollapsibleSection>
      )}

      {/* Targeted WhatsApp Notices */}
      <CollapsibleSection
        title="إرسال إشعار ورابط جروب واتساب لفئة محددة"
        subtitle="إرسال تنبيهات موجهة أو عامة مع تايمر أو تثبيت دائم"
        badge={notices.length}
        defaultOpen={false}
      >
        <div className="space-y-5">
        <form onSubmit={handleAddNotice} className="space-y-4 rounded-xl bg-navy-50/50 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="عنوان الرسالة" required placeholder="مثال: انضم لجروب دفعة Python" value={noticeTitle} onChange={(e) => setNoticeTitle(e.target.value)} />
            <Input label="رابط جروب الواتساب (اختياري)" placeholder="https://chat.whatsapp.com/..." value={waGroupUrl} onChange={(e) => setWaGroupUrl(e.target.value)} dir="ltr" />
            {isAdmin ? (
              <Select
                label="الفئة المستهدفة"
                value={targetKind}
                onChange={(e) => setTargetKind(e.target.value as NoticeTargetKind)}
                options={[
                  { value: 'all', label: 'جميع الطلاب' },
                  { value: 'course', label: 'طلاب دورة محددة' },
                  { value: 'scholarship', label: 'طلاب المنحة الشاملة (الذهبية)' },
                  { value: 'occupation', label: 'فئة دراسية محددة (مدرسة/جامعة/مدرس)' },
                ]}
              />
            ) : (
              <div className="rounded-xl border border-navy-200 bg-white px-3 py-2 text-xs font-semibold text-navy-700 flex items-center">
                بصفتك مدرباً، سيصل الإشعار مباشرة إلى طلاب الدورة التي تختارها.
              </div>
            )}
            {(targetKind === 'course' || !isAdmin) && (
              <Select
                label="اختر الدورة"
                required
                placeholder="اختر..."
                value={targetCourseId}
                onChange={(e) => setTargetCourseId(e.target.value)}
                options={courses.map((c) => ({ value: c.id, label: c.title_ar }))}
              />
            )}
            {targetKind === 'occupation' && (
              <>
                <Select
                  label="اختر الفئة"
                  value={targetOccupation}
                  onChange={(e) => {
                    setTargetOccupation(e.target.value)
                    setTargetStage('')
                    setTargetGrade('')
                  }}
                  options={Object.entries(occupationLabels).map(([value, label]) => ({ value, label }))}
                />
                {targetOccupation === 'school_student' && (
                  <Select
                    label="المرحلة الدراسية"
                    placeholder="كل المراحل"
                    value={targetStage}
                    onChange={(e) => {
                      setTargetStage(e.target.value as EducationStage | '')
                      setTargetGrade('')
                    }}
                    options={Object.entries(educationStageLabels).map(([value, label]) => ({ value, label }))}
                  />
                )}
                {((targetOccupation === 'school_student' && targetStage) || targetOccupation === 'university_student') && (
                  <Select
                    label={targetOccupation === 'school_student' ? 'الصف الدراسي' : 'الفرقة'}
                    placeholder="كل الصفوف"
                    value={targetGrade}
                    onChange={(e) => setTargetGrade(e.target.value)}
                    options={Array.from(
                      { length: targetOccupation === 'school_student' && targetStage ? gradesPerStage[targetStage] : 7 },
                      (_, i) => ({
                        value: String(i + 1),
                        label: gradeLabel(i + 1, targetOccupation === 'school_student' ? (targetStage as EducationStage) : null),
                      })
                    )}
                  />
                )}
              </>
            )}
          </div>
          <div className="space-y-3 rounded-xl border border-navy-100 bg-white p-3.5">
            <p className="text-xs font-bold text-navy-900">مدة بقاء الرسالة / الإعلان (إجراء أساسي):</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setNoticeDurationMode('timer')}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  noticeDurationMode === 'timer'
                    ? 'border-gold-500 bg-gold-100 text-navy-950'
                    : 'border-navy-200 bg-white text-navy-700'
                }`}
              >
                تايمر تنازلي وتختفي تلقائياً بعد الانتهاء
              </button>
              <button
                type="button"
                onClick={() => setNoticeDurationMode('pinned')}
                className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  noticeDurationMode === 'pinned'
                    ? 'border-navy-900 bg-navy-900 text-white'
                    : 'border-navy-200 bg-white text-navy-700'
                }`}
              >
                تثبيت دائم (تفضل ظاهرة على طول حتى أحذفها)
              </button>
            </div>
            {noticeDurationMode === 'timer' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="تختفي بعد كم ساعة؟ *"
                  type="number"
                  min="1"
                  required={!noticeEndsAt}
                  dir="ltr"
                  placeholder="48"
                  value={noticeHours}
                  onChange={(e) => {
                    setNoticeHours(e.target.value)
                    if (e.target.value) setNoticeEndsAt('')
                  }}
                />
                <Input
                  label="أو حدد تاريخ ووقت الانتهاء يدوياً"
                  type="datetime-local"
                  dir="ltr"
                  value={noticeEndsAt}
                  onChange={(e) => {
                    setNoticeEndsAt(e.target.value)
                    if (e.target.value) setNoticeHours('')
                  }}
                />
              </div>
            )}
          </div>
          <Textarea label="نص الرسالة" rows={2} value={noticeBody} onChange={(e) => setNoticeBody(e.target.value)} />
          <Button type="submit" loading={createNotice.isPending}>إرسال الإشعار للفئة</Button>
        </form>

        <div className="space-y-2">
          {notices.map((n) => {
            const isExpired = Boolean(n.ends_at && new Date(n.ends_at).getTime() <= Date.now())
            return (
              <div key={n.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-100 p-3 text-sm">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-navy-950">{n.title_ar}</p>
                    <StatusBadge
                      status={!n.ends_at ? 'approved' : isExpired ? 'cancelled' : 'pending'}
                      label={!n.ends_at ? 'مثبّت دائم' : isExpired ? 'منتهي ومخفي' : `مؤقت حتى ${formatDateAr(n.ends_at!)}`}
                    />
                  </div>
                  <p className="text-xs text-navy-500">{formatDateAr(n.created_at)}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="number"
                    min="1"
                    dir="ltr"
                    placeholder="ساعات"
                    value={editNoticeHoursMap[n.id] ?? ''}
                    onChange={(e) => setEditNoticeHoursMap((m) => ({ ...m, [n.id]: e.target.value }))}
                    className="h-8 w-20 rounded-lg border border-navy-200 px-2 text-xs font-bold text-navy-900"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={!editNoticeHoursMap[n.id] || Number(editNoticeHoursMap[n.id]) <= 0}
                    loading={updateNotice.isPending}
                    onClick={() => {
                      const hrs = Number(editNoticeHoursMap[n.id])
                      if (!hrs || hrs <= 0) return
                      updateNotice.mutate({
                        id: n.id,
                        updates: { ends_at: new Date(Date.now() + hrs * 3600 * 1000).toISOString() },
                      })
                      setEditNoticeHoursMap((m) => ({ ...m, [n.id]: '' }))
                    }}
                  >
                    ضبط الساعات
                  </Button>
                  {n.ends_at && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        loading={updateNotice.isPending}
                        onClick={() =>
                          updateNotice.mutate({
                            id: n.id,
                            updates: {
                              ends_at: new Date(
                                Math.max(Date.now(), new Date(n.ends_at!).getTime()) + 6 * 3600 * 1000,
                              ).toISOString(),
                            },
                          })
                        }
                      >
                        +6س
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        loading={updateNotice.isPending}
                        onClick={() =>
                          updateNotice.mutate({
                            id: n.id,
                            updates: {
                              ends_at: new Date(
                                Math.max(Date.now() + 3600 * 1000, new Date(n.ends_at!).getTime() - 6 * 3600 * 1000),
                              ).toISOString(),
                            },
                          })
                        }
                      >
                        -6س
                      </Button>
                    </>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    loading={updateNotice.isPending}
                    onClick={() =>
                      updateNotice.mutate({
                        id: n.id,
                        updates: {
                          ends_at: n.ends_at ? null : new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
                        },
                      })
                    }
                  >
                    {n.ends_at ? 'تثبيت دائم' : 'تحويل لمؤقت 24س'}
                  </Button>
                  <Button size="sm" variant="danger" loading={deleteNotice.isPending} onClick={() => deleteNotice.mutate(n.id)}>
                    حذف
                  </Button>
                </div>
              </div>
            )
          })}
        </div>
        </div>
      </CollapsibleSection>

      {/* Promo Code Detailed People & Accounts Modal */}
      {activePromoReport && (() => {
        const stats = promoTrackingMap[activePromoReport.id] ?? {
          signedUpAccounts: [],
          usages: [],
          approvedCount: 0,
          pendingCount: 0,
          approvedTotalEgp: 0,
          totalUniquePeople: 0,
        }
        const dueCommission = (stats.approvedTotalEgp * Number(activePromoReport.commission_percent || 0)) / 100
        const signupUrl = `${window.location.origin}/signup?promo=${activePromoReport.code}`
        return (
          <div
            onClick={() => setActivePromoReport(null)}
            className="fixed inset-0 z-40 flex items-center justify-center bg-navy-950/70 p-3 backdrop-blur-sm sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] w-full max-w-4xl space-y-5 overflow-y-auto rounded-3xl border border-navy-200 bg-white p-4 shadow-2xl sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-navy-100 pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-lg font-extrabold text-navy-950">
                      تقرير كود الخصم: <span dir="ltr">{activePromoReport.code}</span>
                    </h3>
                    <span className="rounded-full bg-gold-100 px-2.5 py-0.5 text-xs font-bold text-navy-900">
                      {activePromoReport.discount_type === 'percent'
                        ? `خصم ${activePromoReport.discount_value}%`
                        : `خصم ${formatEgp(activePromoReport.discount_value)}`}
                    </span>
                  </div>
                  <p className="text-xs text-navy-600">
                    صاحب الكود: <strong>{activePromoReport.affiliate_name || 'عام'}</strong>
                    {activePromoReport.affiliate_phone ? <> • <span dir="ltr">{activePromoReport.affiliate_phone}</span></> : null}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <code className="rounded-lg bg-navy-50 px-2.5 py-1 text-[11px] text-navy-800" dir="ltr">
                      {signupUrl}
                    </code>
                    <Button size="sm" variant="outline" onClick={() => copyPromoSignupLink(activePromoReport)}>
                      <Copy className="h-3.5 w-3.5" />
                      {copiedPromoId === activePromoReport.id ? 'تم النسخ ✓' : 'نسخ الرابط'}
                    </Button>
                    <Button size="sm" variant="gold" onClick={() => exportPromoReportExcel(activePromoReport)}>
                      <Download className="h-3.5 w-3.5" />
                      تصدير Excel
                    </Button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePromoReport(null)}
                  className="rounded-xl p-1.5 text-navy-500 hover:bg-navy-100"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                <div className="rounded-2xl border border-navy-100 bg-navy-50/60 p-3 text-center">
                  <p className="text-[11px] text-navy-600">الحسابات المسجلة</p>
                  <p className="mt-1 text-lg font-extrabold text-navy-950">{stats.signedUpAccounts.length}</p>
                </div>
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-3 text-center">
                  <p className="text-[11px] text-emerald-800">المدفوعات المعتمدة</p>
                  <p className="mt-1 text-lg font-extrabold text-emerald-800">{stats.approvedCount}</p>
                </div>
                <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-3 text-center">
                  <p className="text-[11px] text-amber-800">قيد المراجعة</p>
                  <p className="mt-1 text-lg font-extrabold text-amber-800">{stats.pendingCount}</p>
                </div>
                <div className="rounded-2xl border border-navy-100 bg-navy-50/60 p-3 text-center">
                  <p className="text-[11px] text-navy-600">إجمالي المبيعات</p>
                  <p className="mt-1 text-base font-extrabold text-navy-950">{formatEgp(stats.approvedTotalEgp)}</p>
                </div>
                <div className="rounded-2xl border border-gold-300 bg-gold-50/60 p-3 text-center">
                  <p className="text-[11px] text-navy-700">المستحق للعمولة</p>
                  <p className="mt-1 text-base font-extrabold text-navy-950">{formatEgp(dueCommission)}</p>
                </div>
              </div>

              {/* Section 1: Signed Up Accounts */}
              <div className="space-y-2.5">
                <h4 className="text-sm font-extrabold text-navy-950">
                  1. الحسابات التي سجّلت بهذا الكود ({stats.signedUpAccounts.length})
                </h4>
                {stats.signedUpAccounts.length === 0 ? (
                  <p className="rounded-xl bg-navy-50/60 p-3 text-xs text-navy-500">
                    لا توجد حسابات جديدة سجلت بهذا الكود حتى الآن.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {stats.signedUpAccounts.map((acc) => {
                      const wa = acc.phone ? whatsappLink(acc.phone) : null
                      const fullProfile = allProfiles.find((p) => p.id === acc.id)
                      return (
                        <div key={acc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy-100 bg-navy-50/30 p-3 text-xs">
                          <div className="space-y-0.5">
                            <button
                              type="button"
                              onClick={() => fullProfile && setInspectedUser(fullProfile)}
                              className="inline-flex items-center gap-1 font-bold text-navy-950 underline decoration-gold-400/70 underline-offset-4 hover:text-navy-700"
                            >
                              <Eye className="h-3.5 w-3.5 text-gold-600" />
                              {acc.full_name || 'مستخدم'}
                            </button>
                            <p className="text-[11px] text-navy-600">
                              <span dir="ltr">{acc.phone || 'بدون هاتف'}</span> • سجّل في: {formatDateTimeAr(acc.created_at)}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800" dir="ltr">
                              {acc.signup_promo_code || activePromoReport.code}
                            </span>
                            {wa && (
                              <a
                                href={wa}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500"
                              >
                                واتساب
                              </a>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Section 2: Usages in Payments / Orders */}
              <div className="space-y-2.5">
                <h4 className="text-sm font-extrabold text-navy-950">
                  2. الأشخاص الذين استخدموا الكود في الدفع أو الشراء ({stats.usages.length})
                </h4>
                {stats.usages.length === 0 ? (
                  <p className="rounded-xl bg-navy-50/60 p-3 text-xs text-navy-500">
                    لا توجد مدفوعات أو مشتريات بهذا الكود حتى الآن.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {stats.usages.map((u) => {
                      const fullProfile = u.studentId ? allProfiles.find((p) => p.id === u.studentId) : null
                      return (
                        <div key={`${u.kind}-${u.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-navy-100 p-3 text-xs">
                          <div className="space-y-0.5">
                            {fullProfile ? (
                              <button
                                type="button"
                                onClick={() => setInspectedUser(fullProfile)}
                                className="inline-flex items-center gap-1 font-bold text-navy-950 underline decoration-gold-400/70 underline-offset-4 hover:text-navy-700"
                              >
                                <Eye className="h-3.5 w-3.5 text-gold-600" />
                                {u.name}
                              </button>
                            ) : (
                              <p className="font-bold text-navy-950">{u.name}</p>
                            )}
                            <p className="text-[11px] text-navy-600">
                              <span dir="ltr">{u.phone || 'بدون هاتف'}</span> • {u.itemTitle}
                            </p>
                            <p className="text-[11px] text-navy-700">
                              المدفوع: <strong>{formatEgp(u.amountEgp)}</strong> • الخصم: <strong>{formatEgp(u.discountEgp)}</strong> • {formatDateTimeAr(u.createdAt)}
                            </p>
                          </div>
                          <StatusBadge status={u.status} />
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )
      })()}

      <AdminUserInspectorModal user={inspectedUser} onClose={() => setInspectedUser(null)} />
    </div>
  )
}
