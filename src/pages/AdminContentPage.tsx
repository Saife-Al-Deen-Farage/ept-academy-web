import { useState, type FormEvent } from 'react'
import { TargetAudienceFields } from '@/components/TargetAudienceFields'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { Checkbox, FileInput, Input, Select, Textarea } from '@/components/ui/Input'
import {
  useAnnouncements,
  useDeleteAnnouncement,
  useDeleteHonor,
  useDeletePartner,
  useHonors,
  usePartners,
  useSaveAnnouncement,
  useSaveHonor,
  useSavePartner,
} from '@/features/content/useContent'
import { useAllProfiles } from '@/features/profile/useProfile'
import { placementLabels } from '@/lib/labels'
import { avatarUrl, publicMediaUrl, uploadPublicMedia } from '@/lib/storage'
import { displayName, fromDateTimeLocal, toDateTimeLocal } from '@/lib/utils'
import type {
  Announcement,
  AnnouncementPlacement,
  EducationStage,
  Honor,
  HonorPersonKind,
  Partner,
  PartnerKind,
  TargetAudience,
} from '@/types/db'

export function AdminContentPage() {
  const { data: announcements = [] } = useAnnouncements({ includeHidden: true })
  const { data: honors = [] } = useHonors(true)
  const { data: partners = [] } = usePartners(true)
  const { data: profiles = [] } = useAllProfiles()

  const saveAnnouncement = useSaveAnnouncement()
  const deleteAnnouncement = useDeleteAnnouncement()
  const saveHonor = useSaveHonor()
  const deleteHonor = useDeleteHonor()
  const savePartner = useSavePartner()
  const deletePartner = useDeletePartner()

  // Announcement form (create or edit)
  const [editingAnnId, setEditingAnnId] = useState<string | undefined>()
  const [placement, setPlacement] = useState<AnnouncementPlacement>('offer')
  const [annTitle, setAnnTitle] = useState('')
  const [annBody, setAnnBody] = useState('')
  const [annCtaLabel, setAnnCtaLabel] = useState('')
  const [annCtaUrl, setAnnCtaUrl] = useState('')
  const [annPrice, setAnnPrice] = useState('')
  const [annComparePrice, setAnnComparePrice] = useState('')
  const [annStartsAt, setAnnStartsAt] = useState('')
  const [annEndsAt, setAnnEndsAt] = useState('')
  const [annCountdown, setAnnCountdown] = useState(true)
  const [annActive, setAnnActive] = useState(true)
  const [annImage, setAnnImage] = useState<File | null>(null)
  const [annExistingImage, setAnnExistingImage] = useState<string | null>(null)
  const [annAudience, setAnnAudience] = useState<TargetAudience>('all')
  const [annStage, setAnnStage] = useState<EducationStage | ''>('')
  const [annGrade, setAnnGrade] = useState('')

  // Honor form (create or edit)
  const [editingHonorId, setEditingHonorId] = useState<string | undefined>()
  const [honorKind, setHonorKind] = useState<HonorPersonKind>('student')
  const [honorProfileId, setHonorProfileId] = useState('')
  const [honorNameMode, setHonorNameMode] = useState<'full' | 'first'>('full')
  const [honorShowPhoto, setHonorShowPhoto] = useState(true)
  const [honorTitle, setHonorTitle] = useState('')
  const [honorDesc, setHonorDesc] = useState('')
  const [honorActive, setHonorActive] = useState(true)

  // Partner form (create or edit)
  const [editingPartnerId, setEditingPartnerId] = useState<string | undefined>()
  const [partnerKind, setPartnerKind] = useState<PartnerKind>('partner')
  const [partnerName, setPartnerName] = useState('')
  const [partnerDesc, setPartnerDesc] = useState('')
  const [partnerUrl, setPartnerUrl] = useState('')
  const [partnerActive, setPartnerActive] = useState(true)
  const [partnerLogo, setPartnerLogo] = useState<File | null>(null)
  const [partnerExistingLogo, setPartnerExistingLogo] = useState<string | null>(null)

  function startEditAnn(a: Announcement) {
    setEditingAnnId(a.id)
    setPlacement(a.placement)
    setAnnTitle(a.title_ar)
    setAnnBody(a.body_ar)
    setAnnCtaLabel(a.cta_label)
    setAnnCtaUrl(a.cta_url)
    setAnnPrice(a.price_egp !== null ? String(a.price_egp) : '')
    setAnnComparePrice(a.compare_at_price_egp !== null ? String(a.compare_at_price_egp) : '')
    setAnnStartsAt(toDateTimeLocal(a.starts_at))
    setAnnEndsAt(toDateTimeLocal(a.ends_at))
    setAnnCountdown(a.show_countdown)
    setAnnActive(a.is_active)
    setAnnExistingImage(a.image_path)
    setAnnImage(null)
    setAnnAudience(a.target_audience ?? 'all')
    setAnnStage(a.target_stage ?? '')
    setAnnGrade(a.target_grade ? String(a.target_grade) : '')
  }

  function resetAnn() {
    setEditingAnnId(undefined)
    setAnnTitle('')
    setAnnBody('')
    setAnnCtaLabel('')
    setAnnCtaUrl('')
    setAnnPrice('')
    setAnnComparePrice('')
    setAnnStartsAt('')
    setAnnEndsAt('')
    setAnnCountdown(true)
    setAnnActive(true)
    setAnnExistingImage(null)
    setAnnImage(null)
    setAnnAudience('all')
    setAnnStage('')
    setAnnGrade('')
  }

  async function handleSaveAnnouncement(e: FormEvent) {
    e.preventDefault()
    const imgPath = annImage ? await uploadPublicMedia(annImage, 'announcements') : annExistingImage
    await saveAnnouncement.mutateAsync({
      id: editingAnnId,
      placement,
      title_ar: annTitle.trim(),
      body_ar: annBody.trim(),
      cta_label: annCtaLabel.trim(),
      cta_url: annCtaUrl.trim(),
      price_egp: annPrice ? Number(annPrice) : null,
      compare_at_price_egp: annComparePrice ? Number(annComparePrice) : null,
      starts_at: fromDateTimeLocal(annStartsAt),
      ends_at: fromDateTimeLocal(annEndsAt),
      show_countdown: annCountdown,
      image_path: imgPath,
      is_active: annActive,
      target_audience: annAudience,
      target_stage: annAudience === 'school_student' && annStage ? annStage : null,
      target_grade: annGrade ? Number(annGrade) : null,
    })
    resetAnn()
  }

  function startEditHonor(h: Honor) {
    setEditingHonorId(h.id)
    setHonorKind(h.person_kind)
    setHonorProfileId(h.profile_id ?? '')
    setHonorTitle(h.title_ar)
    setHonorDesc(h.description_ar)
    setHonorShowPhoto(Boolean(h.photo_url))
    setHonorActive(h.is_active)
  }

  function resetHonor() {
    setEditingHonorId(undefined)
    setHonorProfileId('')
    setHonorTitle('')
    setHonorDesc('')
    setHonorShowPhoto(true)
    setHonorActive(true)
  }

  async function handleSaveHonor(e: FormEvent) {
    e.preventDefault()
    const picked = profiles.find((p) => p.id === honorProfileId)
    if (!picked) return
    await saveHonor.mutateAsync({
      id: editingHonorId,
      person_kind: honorKind,
      profile_id: picked.id,
      display_name: displayName(picked.full_name || 'طالب متميز', honorNameMode),
      title_ar: honorTitle.trim(),
      description_ar: honorDesc.trim(),
      photo_url: honorShowPhoto ? avatarUrl(picked.avatar_path) : null,
      is_active: honorActive,
    })
    resetHonor()
  }

  function startEditPartner(p: Partner) {
    setEditingPartnerId(p.id)
    setPartnerKind(p.kind)
    setPartnerName(p.name_ar)
    setPartnerDesc(p.description_ar)
    setPartnerUrl(p.website_url)
    setPartnerActive(p.is_active)
    setPartnerExistingLogo(p.logo_path)
    setPartnerLogo(null)
  }

  function resetPartner() {
    setEditingPartnerId(undefined)
    setPartnerName('')
    setPartnerDesc('')
    setPartnerUrl('')
    setPartnerActive(true)
    setPartnerExistingLogo(null)
    setPartnerLogo(null)
  }

  async function handleSavePartner(e: FormEvent) {
    e.preventDefault()
    const logoPath = partnerLogo ? await uploadPublicMedia(partnerLogo, 'partners') : partnerExistingLogo
    await savePartner.mutateAsync({
      id: editingPartnerId,
      kind: partnerKind,
      name_ar: partnerName.trim(),
      description_ar: partnerDesc.trim(),
      website_url: partnerUrl.trim(),
      logo_path: logoPath,
      is_active: partnerActive,
    })
    resetPartner()
  }

  return (
    <div className="space-y-10">
      <h1 className="text-2xl font-bold text-navy-900">إدارة الإعلانات ولوحة الشرف والشركاء</h1>

      {/* Announcements */}
      <CollapsibleSection
        title={editingAnnId ? 'تعديل إعلان / عرض' : 'الإعلانات والعروض والفعاليات'}
        subtitle="إدارة البانرات والعروض التنازلية والفعاليات"
        badge={announcements.length}
        defaultOpen={false}
      >
        <div className="space-y-5">
        <form onSubmit={handleSaveAnnouncement} className="space-y-4 rounded-xl bg-navy-50/50 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="الموضع"
              value={placement}
              onChange={(e) => setPlacement(e.target.value as AnnouncementPlacement)}
              options={Object.entries(placementLabels).map(([value, label]) => ({ value, label }))}
            />
            <Input label="العنوان" required value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} />
            <Input label="نص الزر (اختياري)" value={annCtaLabel} onChange={(e) => setAnnCtaLabel(e.target.value)} />
            <Input label="رابط الزر (مثل /products أو https://...)" value={annCtaUrl} onChange={(e) => setAnnCtaUrl(e.target.value)} dir="ltr" />
            <Input label="السعر (اختياري)" type="number" min="0" value={annPrice} onChange={(e) => setAnnPrice(e.target.value)} dir="ltr" />
            <Input label="السعر قبل الخصم (اختياري)" type="number" min="0" value={annComparePrice} onChange={(e) => setAnnComparePrice(e.target.value)} dir="ltr" />
            <Input label="يبدأ في (اختياري)" type="datetime-local" value={annStartsAt} onChange={(e) => setAnnStartsAt(e.target.value)} dir="ltr" />
            <Input label="ينتهي في (للعد التنازلي)" type="datetime-local" value={annEndsAt} onChange={(e) => setAnnEndsAt(e.target.value)} dir="ltr" />
          </div>
          <Textarea label="التفاصيل" rows={2} value={annBody} onChange={(e) => setAnnBody(e.target.value)} />
          <TargetAudienceFields
            audience={annAudience}
            stage={annStage}
            grade={annGrade}
            onChange={(next) => {
              setAnnAudience(next.audience)
              setAnnStage(next.stage)
              setAnnGrade(next.grade)
            }}
          />
          <FileInput label="صورة (اختياري)" currentUrl={publicMediaUrl(annExistingImage)} file={annImage} onChange={setAnnImage} />
          <div className="flex flex-wrap gap-6">
            <Checkbox label="إظهار عداد تنازلي (تايمر)" checked={annCountdown} onChange={(e) => setAnnCountdown(e.target.checked)} />
            <Checkbox label="نشط وظاهر للزوار" checked={annActive} onChange={(e) => setAnnActive(e.target.checked)} />
          </div>
          <div className="flex gap-2">
            <Button type="submit" loading={saveAnnouncement.isPending}>
              {editingAnnId ? 'حفظ التعديلات' : 'نشر الإعلان'}
            </Button>
            {editingAnnId && <Button variant="outline" onClick={resetAnn}>إلغاء</Button>}
          </div>
        </form>

        <div className="space-y-2">
          {announcements.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-100 p-3 text-sm">
              <div className="space-y-0.5">
                <span className="text-xs font-semibold text-navy-500">{placementLabels[a.placement]}</span>
                <p className="font-bold text-navy-950">{a.title_ar}</p>
                {a.ends_at && (
                  <p className="text-[11px] text-navy-500" dir="ltr">
                    ينتهي في: {new Date(a.ends_at).toLocaleString('ar-EG')}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={a.is_active ? 'approved' : 'cancelled'} label={a.is_active ? 'نشط' : 'متوقف / مخفي'} />
                <Button
                  size="sm"
                  variant={a.is_active ? 'outline' : 'gold'}
                  loading={saveAnnouncement.isPending}
                  onClick={() =>
                    saveAnnouncement.mutate({
                      id: a.id,
                      placement: a.placement,
                      title_ar: a.title_ar,
                      body_ar: a.body_ar,
                      cta_label: a.cta_label,
                      cta_url: a.cta_url,
                      price_egp: a.price_egp,
                      compare_at_price_egp: a.compare_at_price_egp,
                      starts_at: a.starts_at,
                      ends_at: a.ends_at,
                      show_countdown: a.show_countdown,
                      image_path: a.image_path,
                      is_active: !a.is_active,
                      target_audience: a.target_audience,
                      target_stage: a.target_stage,
                      target_grade: a.target_grade,
                    })
                  }
                >
                  {a.is_active ? 'إيقاف الآن' : 'تشغيل الآن'}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  loading={saveAnnouncement.isPending}
                  onClick={() => {
                    const now = new Date()
                    const fourDays = new Date(now.getTime() + 4 * 24 * 60 * 60 * 1000)
                    saveAnnouncement.mutate({
                      id: a.id,
                      placement: a.placement,
                      title_ar: a.title_ar,
                      body_ar: a.body_ar,
                      cta_label: a.cta_label,
                      cta_url: a.cta_url,
                      price_egp: a.price_egp,
                      compare_at_price_egp: a.compare_at_price_egp,
                      starts_at: now.toISOString(),
                      ends_at: fourDays.toISOString(),
                      show_countdown: true,
                      image_path: a.image_path,
                      is_active: true,
                      target_audience: a.target_audience,
                      target_stage: a.target_stage,
                      target_grade: a.target_grade,
                    })
                  }}
                >
                  بدء/إعادة ضبط 4 أيام
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  loading={saveAnnouncement.isPending}
                  onClick={() => {
                    const endNow = new Date()
                    const startBefore = a.starts_at && new Date(a.starts_at).getTime() < endNow.getTime()
                      ? a.starts_at
                      : new Date(endNow.getTime() - 1000).toISOString()
                    saveAnnouncement.mutate({
                      id: a.id,
                      placement: a.placement,
                      title_ar: a.title_ar,
                      body_ar: a.body_ar,
                      cta_label: a.cta_label,
                      cta_url: a.cta_url,
                      price_egp: a.price_egp,
                      compare_at_price_egp: a.compare_at_price_egp,
                      starts_at: startBefore,
                      ends_at: endNow.toISOString(),
                      show_countdown: false,
                      image_path: a.image_path,
                      is_active: a.is_active,
                      target_audience: a.target_audience,
                      target_stage: a.target_stage,
                      target_grade: a.target_grade,
                    })
                  }}
                >
                  تصفير التايمر
                </Button>
                <Button size="sm" variant="outline" onClick={() => startEditAnn(a)}>تعديل</Button>
                <Button size="sm" variant="danger" onClick={() => deleteAnnouncement.mutate(a.id)}>حذف</Button>
              </div>
            </div>
          ))}
        </div>
        </div>
      </CollapsibleSection>

      {/* Honors */}
      <CollapsibleSection
        title={editingHonorId ? 'تعديل تكريم' : 'لوحة الشرف والتكريم (بدون إظهار الهاتف)'}
        subtitle="تكريم الطلاب والمدربين المتميزين"
        badge={honors.length}
        defaultOpen={false}
      >
        <div className="space-y-5">
        <form onSubmit={handleSaveHonor} className="space-y-4 rounded-xl bg-navy-50/50 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="الصفة"
              value={honorKind}
              onChange={(e) => setHonorKind(e.target.value as HonorPersonKind)}
              options={[
                { value: 'student', label: 'طالب' },
                { value: 'instructor', label: 'مدرب' },
              ]}
            />
            <Select
              label="اختر الشخص من المسجلين"
              required
              placeholder="اختر..."
              value={honorProfileId}
              onChange={(e) => setHonorProfileId(e.target.value)}
              options={profiles.map((p) => ({ value: p.id, label: p.full_name || p.phone || p.id }))}
            />
            <Select
              label="طريقة عرض الاسم"
              value={honorNameMode}
              onChange={(e) => setHonorNameMode(e.target.value as 'full' | 'first')}
              options={[
                { value: 'full', label: 'الاسم الكامل / الثلاثي' },
                { value: 'first', label: 'الاسم الأول فقط' },
              ]}
            />
            <Input label="اللقب / سبب التكريم" placeholder="مثل: الأول في مسابقة البرمجة" value={honorTitle} onChange={(e) => setHonorTitle(e.target.value)} />
          </div>
          <Textarea label="كلمة إضافية (اختياري)" rows={2} value={honorDesc} onChange={(e) => setHonorDesc(e.target.value)} />
          <div className="flex flex-wrap gap-6">
            <Checkbox label="إظهار الصورة الشخصية" checked={honorShowPhoto} onChange={(e) => setHonorShowPhoto(e.target.checked)} />
            <Checkbox label="نشط وظاهر في الموقع" checked={honorActive} onChange={(e) => setHonorActive(e.target.checked)} />
          </div>
          <div className="flex gap-2">
            <Button type="submit" variant="gold" loading={saveHonor.isPending}>
              {editingHonorId ? 'حفظ التعديلات' : 'إضافة للوحة الشرف'}
            </Button>
            {editingHonorId && <Button variant="outline" onClick={resetHonor}>إلغاء</Button>}
          </div>
        </form>

        <div className="grid gap-3 sm:grid-cols-2">
          {honors.map((h) => (
            <div key={h.id} className="flex items-center justify-between gap-3 rounded-xl border border-gold-200 p-3">
              <div>
                <p className="font-bold text-navy-950">{h.display_name}</p>
                <p className="text-xs text-navy-500">{h.title_ar}</p>
              </div>
              <div className="flex gap-1.5">
                <Button size="sm" variant="outline" onClick={() => startEditHonor(h)}>تعديل</Button>
                <Button size="sm" variant="danger" onClick={() => deleteHonor.mutate(h.id)}>حذف</Button>
              </div>
            </div>
          ))}
        </div>
        </div>
      </CollapsibleSection>

      {/* Partners */}
      <CollapsibleSection
        title={editingPartnerId ? 'تعديل شريك / اعتماد' : 'بروتوكولات التعاون والاعتمادات'}
        subtitle="الشركاء والجهات المعتمدة"
        badge={partners.length}
        defaultOpen={false}
      >
        <div className="space-y-5">
        <form onSubmit={handleSavePartner} className="space-y-4 rounded-xl bg-navy-50/50 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="النوع"
              value={partnerKind}
              onChange={(e) => setPartnerKind(e.target.value as PartnerKind)}
              options={[
                { value: 'partner', label: 'بروتوكول تعاون / شريك' },
                { value: 'accreditation', label: 'اعتماد' },
              ]}
            />
            <Input label="الاسم" required value={partnerName} onChange={(e) => setPartnerName(e.target.value)} />
            <Input label="وصف مختصر" value={partnerDesc} onChange={(e) => setPartnerDesc(e.target.value)} />
            <Input label="رابط الموقع (اختياري)" value={partnerUrl} onChange={(e) => setPartnerUrl(e.target.value)} dir="ltr" />
          </div>
          <FileInput label="اللوجو" shape="square" currentUrl={publicMediaUrl(partnerExistingLogo)} file={partnerLogo} onChange={setPartnerLogo} />
          <Checkbox label="نشط وظاهر في الموقع" checked={partnerActive} onChange={(e) => setPartnerActive(e.target.checked)} />
          <div className="flex gap-2">
            <Button type="submit" loading={savePartner.isPending}>
              {editingPartnerId ? 'حفظ التعديلات' : 'إضافة'}
            </Button>
            {editingPartnerId && <Button variant="outline" onClick={resetPartner}>إلغاء</Button>}
          </div>
        </form>

        <div className="grid gap-3 sm:grid-cols-3">
          {partners.map((p) => {
            const logo = publicMediaUrl(p.logo_path)
            return (
              <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl border border-navy-100 p-3">
                <div className="flex items-center gap-2 min-w-0">
                  {logo && <img src={logo} alt={p.name_ar} className="h-9 w-9 rounded object-contain shrink-0" />}
                  <span className="text-sm font-bold text-navy-900 truncate">{p.name_ar}</span>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <Button size="sm" variant="outline" onClick={() => startEditPartner(p)}>تعديل</Button>
                  <Button size="sm" variant="danger" onClick={() => deletePartner.mutate(p.id)}>حذف</Button>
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
