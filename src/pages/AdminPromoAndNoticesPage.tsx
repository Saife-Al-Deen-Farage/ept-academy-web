import { useMemo, useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { Checkbox, Input, Select, Textarea } from '@/components/ui/Input'
import { Table } from '@/components/ui/Table'
import { useAuth } from '@/features/auth/useAuth'
import { useCourses } from '@/features/courses/useCourses'
import { useAllNoticesAdmin, useCreateNotice, useDeleteNotice, useUpdateNotice } from '@/features/notices/useNotices'
import { useDeletePromoCode, usePromoCodesAdmin, useSavePromoCode } from '@/features/promo/usePromoCodes'
import { educationStageLabels, gradeLabel, gradesPerStage, occupationLabels } from '@/lib/labels'
import { supabase } from '@/lib/supabase'
import { formatDateAr, formatEgp, fromDateTimeLocal, getErrorMessage } from '@/lib/utils'
import type { DiscountType, EducationStage, NoticeTargetKind, PromoCode, PromoTarget } from '@/types/db'

export function AdminPromoAndNoticesPage() {
  const { user, isAdmin } = useAuth()
  const { data: promos = [] } = usePromoCodesAdmin()
  const { data: notices = [] } = useAllNoticesAdmin()
  const { data: courses = [] } = useCourses(true)

  const savePromo = useSavePromoCode()
  const deletePromo = useDeletePromoCode()
  const createNotice = useCreateNotice()
  const updateNotice = useUpdateNotice()
  const deleteNotice = useDeleteNotice()

  const { data: promoStatsMap = {} } = useQuery({
    queryKey: ['admin', 'promo-commission-stats'],
    enabled: isAdmin,
    queryFn: async () => {
      const [{ data: payRows }, { data: ordRows }] = await Promise.all([
        supabase
          .from('payments')
          .select('promo_code_id, amount_egp')
          .eq('status', 'approved')
          .not('promo_code_id', 'is', null),
        supabase
          .from('product_orders')
          .select('promo_code_id, amount_egp')
          .eq('status', 'approved')
          .not('promo_code_id', 'is', null),
      ])
      const stats: Record<string, { count: number; totalEgp: number }> = {}
      for (const row of [...(payRows ?? []), ...(ordRows ?? [])]) {
        const pid = row.promo_code_id as string | null
        if (!pid) continue
        if (!stats[pid]) stats[pid] = { count: 0, totalEgp: 0 }
        stats[pid].count += 1
        stats[pid].totalEgp += Number(row.amount_egp) || 0
      }
      return stats
    },
  })

  const totalPendingCommission = useMemo(
    () =>
      promos.reduce((sum, p) => {
        const st = promoStatsMap[p.id]
        if (!st || !p.commission_percent) return sum
        return sum + (st.totalEgp * Number(p.commission_percent)) / 100
      }, 0),
    [promos, promoStatsMap],
  )

  // Promo form
  const [code, setCode] = useState('')
  const [affiliateName, setAffiliateName] = useState('')
  const [affiliatePhone, setAffiliatePhone] = useState('')
  const [commissionPercent, setCommissionPercent] = useState('10')
  const [discountType, setDiscountType] = useState<DiscountType>('percent')
  const [discountValue, setDiscountValue] = useState('10')
  const [appliesTo, setAppliesTo] = useState<PromoTarget>('all')
  const [maxUses, setMaxUses] = useState('')
  const [expiresAt, setExpiresAt] = useState('')
  const [promoActive, setPromoActive] = useState(true)
  const [promoErr, setPromoErr] = useState('')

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
        max_uses: maxUses ? Number(maxUses) : null,
        expires_at: fromDateTimeLocal(expiresAt),
        is_active: promoActive,
      })
      setCode('')
      setAffiliateName('')
      setAffiliatePhone('')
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
          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="الكود (إنجليزي)" required placeholder="SAIF10" value={code} onChange={(e) => setCode(e.target.value)} dir="ltr" />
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
              { key: 'code', header: 'الكود', render: (r) => <strong dir="ltr">{r.code}</strong> },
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
                header: 'المشترين والمبيعات',
                render: (r) => {
                  const st = promoStatsMap[r.id]
                  const approvedCount = st?.count ?? 0
                  const totalEgp = st?.totalEgp ?? 0
                  return (
                    <div className="text-xs">
                      <p className="font-bold text-navy-900">
                        {approvedCount} معتمد (إجمالي الاستخدام: {r.uses_count}
                        {r.max_uses ? ` / ${r.max_uses}` : ''})
                      </p>
                      <p className="text-navy-500">المبيعات: {formatEgp(totalEgp)}</p>
                    </div>
                  )
                },
              },
              {
                key: 'comm',
                header: 'نسبة ومستحق المدرس',
                render: (r) => {
                  const totalEgp = promoStatsMap[r.id]?.totalEgp ?? 0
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
                render: (r) => (
                  <div className="flex flex-wrap gap-1.5">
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
                ),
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
    </div>
  )
}
