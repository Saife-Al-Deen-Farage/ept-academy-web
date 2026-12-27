import { useEffect, useState, type FormEvent } from 'react'
import { BookOpen, Crown, Sparkles, Users } from 'lucide-react'
import { GoldBadge, StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { EmptyState } from '@/components/ui/EmptyState'
import { Checkbox, FileInput, Input, Select, Textarea } from '@/components/ui/Input'
import { Table } from '@/components/ui/Table'
import { useAuth } from '@/features/auth/useAuth'
import { useDecideVipSub, useDeleteVipPlan, useSaveVipPlan, useVipPlans, useVipSubsAdmin } from '@/features/vip/useVip'
import {
  useAllScholarshipPrograms,
  useDecideScholarshipEnrollment,
  useDeleteScholarshipItem,
  useSaveScholarshipItem,
  useSaveScholarshipProgram,
  useScholarshipEnrollmentsAdmin,
  type ScholarshipEnrollmentWithDetails,
} from '@/features/scholarship/useScholarship'
import { scholarshipStatusLabels } from '@/lib/labels'
import { openReceipt, publicMediaUrl, uploadPublicMedia } from '@/lib/storage'
import { formatDateAr, formatEgp, getErrorMessage, linesToList } from '@/lib/utils'
import type { ScholarshipItemKind } from '@/types/db'

export function AdminScholarshipPage() {
  const { user } = useAuth()
  const { data: programs = [], isLoading } = useAllScholarshipPrograms()
  const { data: enrollments = [] } = useScholarshipEnrollmentsAdmin()
  const saveProgram = useSaveScholarshipProgram()
  const saveItem = useSaveScholarshipItem()
  const deleteItem = useDeleteScholarshipItem()
  const decideEnrollment = useDecideScholarshipEnrollment()
  const { data: vipPlans = [] } = useVipPlans(true)
  const { data: vipSubs = [] } = useVipSubsAdmin(true)
  const saveVipPlan = useSaveVipPlan()
  const deleteVipPlan = useDeleteVipPlan()
  const decideVipSub = useDecideVipSub()
  const [vipTitle, setVipTitle] = useState('')
  const [vipDesc, setVipDesc] = useState('')
  const [vipPrice, setVipPrice] = useState('250')
  const [vipDays, setVipDays] = useState('30')
  const [vipCertDisc, setVipCertDisc] = useState('25')

  const program = programs[0]

  const [titleAr, setTitleAr] = useState('')
  const [taglineAr, setTaglineAr] = useState('')
  const [summaryAr, setSummaryAr] = useState('')
  const [descriptionAr, setDescriptionAr] = useState('')
  const [offersAr, setOffersAr] = useState('')
  const [ageMin, setAgeMin] = useState('10')
  const [ageMax, setAgeMax] = useState('23')
  const [totalHours, setTotalHours] = useState('0')
  const [totalPrice, setTotalPrice] = useState('7000')
  const [installmentText, setInstallmentText] = useState('3,4')
  const [requirementsText, setRequirementsText] = useState('')
  const [benefitsText, setBenefitsText] = useState('')
  const [isPublished, setIsPublished] = useState(true)
  const [isFeatured, setIsFeatured] = useState(true)
  const [savedMsg, setSavedMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  // Item form (create or edit)
  const [editingItemId, setEditingItemId] = useState<string | undefined>()
  const [itemsSectionOpen, setItemsSectionOpen] = useState(false)
  const [itemKind, setItemKind] = useState<ScholarshipItemKind>('subject')
  const [itemName, setItemName] = useState('')
  const [itemDesc, setItemDesc] = useState('')
  const [itemImage, setItemImage] = useState<File | null>(null)
  const [existingItemImage, setExistingItemImage] = useState<string | null>(null)
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!program) return
    setTitleAr(program.title_ar)
    setTaglineAr(program.tagline_ar)
    setSummaryAr(program.summary_ar)
    setDescriptionAr(program.description_ar)
    setOffersAr(program.offers_ar)
    setAgeMin(String(program.age_min))
    setAgeMax(String(program.age_max))
    setTotalHours(String(program.total_hours))
    setTotalPrice(String(program.total_price_egp))
    setInstallmentText(program.installment_options.join(','))
    setRequirementsText(program.requirements.join('\n'))
    setBenefitsText(program.benefits.join('\n'))
    setIsPublished(program.is_published)
    setIsFeatured(program.is_featured)
  }, [program])

  async function handleSaveProgram(e: FormEvent) {
    e.preventDefault()
    setSavedMsg('')
    setErrorMsg('')
    const options = installmentText
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 12)

    try {
      await saveProgram.mutateAsync({
        id: program?.id,
        slug: program?.slug ?? 'comprehensive',
        title_ar: titleAr,
        tagline_ar: taglineAr,
        summary_ar: summaryAr,
        description_ar: descriptionAr,
        offers_ar: offersAr,
        age_min: Number(ageMin) || 10,
        age_max: Number(ageMax) || 23,
        total_hours: Number(totalHours) || 0,
        total_price_egp: Number(totalPrice) || 0,
        installment_options: options.length > 0 ? options : [3, 4],
        requirements: linesToList(requirementsText),
        benefits: linesToList(benefitsText),
        is_published: isPublished,
        is_featured: isFeatured,
      })
      setSavedMsg('تم حفظ خطة المنحة بنجاح')
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'تعذر حفظ خطة المنحة'))
    }
  }

  function startEditItem(item: { id: string; kind: ScholarshipItemKind; name_ar: string; description_ar: string; image_path: string | null }) {
    setEditingItemId(item.id)
    setItemKind(item.kind)
    setItemName(item.name_ar)
    setItemDesc(item.description_ar)
    setExistingItemImage(item.image_path)
    setItemImage(null)
  }

  function resetItemForm() {
    setEditingItemId(undefined)
    setItemName('')
    setItemDesc('')
    setExistingItemImage(null)
    setItemImage(null)
  }

  async function handleAddItem(e: FormEvent) {
    e.preventDefault()
    if (!program || !itemName.trim()) return
    setErrorMsg('')
    try {
      const imagePath = itemImage ? await uploadPublicMedia(itemImage, 'scholarship') : existingItemImage
      await saveItem.mutateAsync({
        id: editingItemId,
        program_id: program.id,
        kind: itemKind,
        name_ar: itemName.trim(),
        description_ar: itemDesc.trim(),
        image_path: imagePath,
        sort_order: editingItemId ? undefined : (program.scholarship_items?.length ?? 0) + 1,
      })
      resetItemForm()
    } catch (err) {
      setErrorMsg(getErrorMessage(err, 'تعذر حفظ البند'))
    }
  }

  if (isLoading) return <p className="text-sm text-navy-500">جاري تحميل بيانات المنحة...</p>

  const pendingScholarshipCount = enrollments.filter((e) => e.status === 'pending').length
  const pendingVipCount = vipSubs.filter((s) => s.status === 'pending').length

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-navy-900">إدارة المنحة الشاملة</h1>
        <p className="text-xs text-navy-500">اضغط على أي قسم لفتحه — الأقسام التي بها طلبات تنتظر قرارك يظهر عليها تنبيه أحمر.</p>
      </div>

      <CollapsibleSection
        title="خطة المنحة وتفاصيلها"
        subtitle="تعديل عنوان المنحة، المصاريف، الأقساط، الأوراق المطلوبة والمميزات"
        badge={program?.is_published ? 'منشورة' : 'مسودة'}
        icon={<Crown className="h-5 w-5" />}
        defaultOpen={false}
      >
        <form onSubmit={handleSaveProgram} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="عنوان المنحة" required value={titleAr} onChange={(e) => setTitleAr(e.target.value)} />
            <Input label="سطر تعريفي مختصر" value={taglineAr} onChange={(e) => setTaglineAr(e.target.value)} />
            <Input label="المصاريف (ج.م)" type="number" min="0" value={totalPrice} onChange={(e) => setTotalPrice(e.target.value)} dir="ltr" />
            <Input label="خيارات الأقساط (مفصولة بفاصلة مثل: 3,4)" value={installmentText} onChange={(e) => setInstallmentText(e.target.value)} dir="ltr" />
            <Input label="إجمالي الساعات" type="number" min="0" value={totalHours} onChange={(e) => setTotalHours(e.target.value)} dir="ltr" />
            <div className="grid grid-cols-2 gap-3">
              <Input label="أقل سن" type="number" min="0" value={ageMin} onChange={(e) => setAgeMin(e.target.value)} dir="ltr" />
              <Input label="أقصى سن" type="number" min="0" value={ageMax} onChange={(e) => setAgeMax(e.target.value)} dir="ltr" />
            </div>
          </div>

          <Textarea label="الخلاصة (لمن يريد الزبدة سريعاً)" rows={3} value={summaryAr} onChange={(e) => setSummaryAr(e.target.value)} />
          <Textarea label="تفاصيل الخطة الكاملة" rows={4} value={descriptionAr} onChange={(e) => setDescriptionAr(e.target.value)} />
          <Textarea label="العروض على المنحة (اختياري)" rows={2} value={offersAr} onChange={(e) => setOffersAr(e.target.value)} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Textarea label="الأوراق المطلوبة (سطر لكل بند)" rows={4} value={requirementsText} onChange={(e) => setRequirementsText(e.target.value)} />
            <Textarea label="المميزات والفوائد (سطر لكل بند)" rows={4} value={benefitsText} onChange={(e) => setBenefitsText(e.target.value)} />
          </div>

          <div className="flex flex-wrap gap-6">
            <Checkbox label="منشورة للطلاب" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
            <Checkbox label="تظهر كإعلان مميز في الرئيسية" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
          </div>

          {savedMsg && <p className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{savedMsg}</p>}
          {errorMsg && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{errorMsg}</p>}
          <Button type="submit" loading={saveProgram.isPending}>حفظ الخطة</Button>
        </form>
      </CollapsibleSection>

      {program && (
        <CollapsibleSection
          title="المواد والمهارات داخل المنحة"
          subtitle="إضافة أو تعديل أو حذف المواد والمهارات وصورها"
          badge={`${program.scholarship_items.length} بند`}
          icon={<BookOpen className="h-5 w-5" />}
          open={itemsSectionOpen || Boolean(editingItemId)}
          onToggle={(next) => {
            setItemsSectionOpen(next)
            if (!next && editingItemId) resetItemForm()
          }}
        >
          <div className="space-y-5">
          <form onSubmit={handleAddItem} className="grid gap-4 rounded-xl bg-navy-50/60 p-4 sm:grid-cols-2">
            <Select
              label="النوع"
              value={itemKind}
              onChange={(e) => setItemKind(e.target.value as ScholarshipItemKind)}
              options={[
                { value: 'subject', label: 'مادة دراسية' },
                { value: 'skill', label: 'مهارة (بصورة)' },
              ]}
            />
            <Input label="الاسم" required value={itemName} onChange={(e) => setItemName(e.target.value)} />
            <Input label="وصف مختصر" value={itemDesc} onChange={(e) => setItemDesc(e.target.value)} />
            <FileInput
              label="صورة (اختياري)"
              shape="square"
              currentUrl={publicMediaUrl(existingItemImage)}
              file={itemImage}
              onChange={setItemImage}
            />
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" size="sm" variant="gold" loading={saveItem.isPending}>
                {editingItemId ? 'حفظ تعديل البند' : 'إضافة البند'}
              </Button>
              {editingItemId && (
                <Button size="sm" variant="outline" onClick={resetItemForm}>
                  إلغاء
                </Button>
              )}
            </div>
          </form>

          <div className="grid gap-3 sm:grid-cols-2">
            {program.scholarship_items.map((item) => {
              const img = publicMediaUrl(item.image_path)
              return (
                <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-navy-100 p-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {img && <img src={img} alt={item.name_ar} className="h-10 w-10 rounded-lg object-cover shrink-0" />}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-navy-500">
                        {item.kind === 'subject' ? 'مادة' : 'مهارة'}
                      </p>
                      <p className="text-sm font-bold text-navy-900 truncate">{item.name_ar}</p>
                    </div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <Button size="sm" variant="outline" onClick={() => startEditItem(item)}>
                      تعديل
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => deleteItem.mutate(item.id)}>
                      حذف
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
          </div>
        </CollapsibleSection>
      )}

      <CollapsibleSection
        title="طلبات الالتحاق بالمنحة"
        subtitle="مراجعة طلبات الطلاب ومنح العضوية الذهبية أو الرفض"
        urgentCount={pendingScholarshipCount}
        badge={`${enrollments.length} إجمالي`}
        icon={<Users className="h-5 w-5" />}
        defaultOpen={false}
      >
        {enrollments.length === 0 ? (
          <EmptyState title="لا توجد طلبات حالياً" />
        ) : (
          <Table<ScholarshipEnrollmentWithDetails>
            data={enrollments}
            getRowKey={(r) => r.id}
            columns={[
              {
                key: 'student',
                header: 'الطالب',
                render: (r) => (
                  <div>
                    <p className="font-bold text-navy-950">{r.profiles?.full_name || '—'}</p>
                    <p className="text-xs text-navy-500" dir="ltr">{r.profiles?.phone}</p>
                    {r.guardian_phone && (
                      <p className="text-xs text-navy-400">ولي الأمر: {r.guardian_name} ({r.guardian_phone})</p>
                    )}
                  </div>
                ),
              },
              {
                key: 'plan',
                header: 'الخطة',
                render: (r) => `${formatEgp(r.total_price_egp)} (${r.installments_count} أقساط)`,
              },
              {
                key: 'status',
                header: 'الحالة',
                render: (r) => (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <StatusBadge status={r.status} label={scholarshipStatusLabels[r.status]} />
                    {(r.status === 'approved' || r.status === 'completed') && <GoldBadge compact />}
                  </div>
                ),
              },
              { key: 'date', header: 'التاريخ', render: (r) => formatDateAr(r.requested_at) },
              {
                key: 'actions',
                header: 'الإجراء',
                render: (r) =>
                  r.status === 'pending' ? (
                    <div className="space-y-2 min-w-44">
                      <input
                        type="text"
                        placeholder="سبب الرفض (اختياري)"
                        value={reasonMap[r.id] ?? ''}
                        onChange={(e) => setReasonMap((m) => ({ ...m, [r.id]: e.target.value }))}
                        className="w-full rounded-lg border border-navy-200 px-2 py-1 text-xs"
                      />
                      <div className="flex gap-1.5">
                        <Button
                          size="sm"
                          onClick={() =>
                            user &&
                            decideEnrollment.mutate({
                              id: r.id,
                              status: 'approved',
                              decidedBy: user.id,
                            })
                          }
                        >
                          قبول ومنح الذهبية
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() =>
                            user &&
                            decideEnrollment.mutate({
                              id: r.id,
                              status: 'rejected',
                              decidedBy: user.id,
                              reason: reasonMap[r.id],
                            })
                          }
                        >
                          رفض
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <span className="text-xs text-navy-400">{r.decision_reason || 'تم الحسم'}</span>
                  ),
              },
            ]}
          />
        )}
      </CollapsibleSection>

      {/* Monthly VIP Subscription Plans Management */}
      <CollapsibleSection
        title="باقات الاشتراك الشهري VIP ومشتركيها"
        subtitle="إدارة باقات VIP الشهرية ومراجعة إيصالات المشتركين"
        urgentCount={pendingVipCount}
        badge={`${vipPlans.length} باقة • ${vipSubs.length} مشترك`}
        icon={<Sparkles className="h-5 w-5" />}
        defaultOpen={false}
      >
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              if (!vipTitle.trim()) return
              await saveVipPlan.mutateAsync({
                titleAr: vipTitle,
                descriptionAr: vipDesc,
                priceEgp: Number(vipPrice) || 0,
                durationDays: Number(vipDays) || 30,
                certDiscountPercent: Number(vipCertDisc) || 0,
                isActive: true,
              })
              setVipTitle('')
              setVipDesc('')
            }}
            className="grid gap-3 rounded-xl bg-navy-50/50 p-4 sm:grid-cols-4 items-end"
          >
            <Input label="اسم الباقة *" required placeholder="باقة VIP الشهرية" value={vipTitle} onChange={(e) => setVipTitle(e.target.value)} />
            <Input label="السعر (ج.م)" type="number" min="0" value={vipPrice} onChange={(e) => setVipPrice(e.target.value)} dir="ltr" />
            <Input label="المدة (أيام)" type="number" min="1" value={vipDays} onChange={(e) => setVipDays(e.target.value)} dir="ltr" />
            <Input label="خصم الشهادات (%)" type="number" min="0" max="100" value={vipCertDisc} onChange={(e) => setVipCertDisc(e.target.value)} dir="ltr" />
            <div className="sm:col-span-3">
              <Input label="مميزات الباقة" placeholder="دخول المحاضرات المباشرة + خصم الشهادات..." value={vipDesc} onChange={(e) => setVipDesc(e.target.value)} />
            </div>
            <Button type="submit" variant="gold" loading={saveVipPlan.isPending}>إضافة باقة VIP</Button>
          </form>

          {vipPlans.length > 0 && (
            <div className="grid gap-2 sm:grid-cols-2">
              {vipPlans.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl border border-navy-100 p-3 text-xs">
                  <div>
                    <p className="font-bold text-navy-950">{p.title_ar} — {formatEgp(p.price_egp)}</p>
                    <p className="text-navy-500">{p.duration_days} يوم • خصم شهادات {p.cert_discount_percent}%</p>
                  </div>
                  <Button size="sm" variant="danger" onClick={() => deleteVipPlan.mutate(p.id)}>حذف</Button>
                </div>
              ))}
            </div>
          )}

          {vipSubs.length > 0 && (
            <Table
              data={vipSubs}
              getRowKey={(s) => s.id}
              columns={[
                { key: 'student', header: 'الطالب', render: (s) => s.profiles?.full_name || 'طالب' },
                { key: 'plan', header: 'الباقة', render: (s) => s.vip_plans?.title_ar || 'VIP' },
                { key: 'amt', header: 'المبلغ', render: (s) => formatEgp(s.amount_egp) },
                { key: 'receipt', header: 'الإيصال', render: (s) => <Button size="sm" variant="outline" onClick={() => openReceipt(s.receipt_path)}>عرض</Button> },
                { key: 'status', header: 'الحالة', render: (s) => <StatusBadge status={s.status} /> },
                {
                  key: 'action',
                  header: 'القرار',
                  render: (s) =>
                    s.status === 'pending' && user ? (
                      <div className="flex gap-1.5">
                        <Button
                          size="sm"
                          variant="gold"
                          onClick={() =>
                            decideVipSub.mutate({
                              id: s.id,
                              status: 'approved',
                              durationDays: s.vip_plans?.duration_days ?? 30,
                              decidedBy: user.id,
                            })
                          }
                        >
                          تفعيل
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() =>
                            decideVipSub.mutate({
                              id: s.id,
                              status: 'rejected',
                              durationDays: 0,
                              decidedBy: user.id,
                            })
                          }
                        >
                          رفض
                        </Button>
                      </div>
                    ) : (
                      '—'
                    ),
                },
              ]}
            />
          )}
        </div>
      </CollapsibleSection>
    </div>
  )
}
