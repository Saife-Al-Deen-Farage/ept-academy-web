import { useState, type FormEvent } from 'react'
import { MessageSquare, Package, ShoppingBag } from 'lucide-react'
import { TargetAudienceFields } from '@/components/TargetAudienceFields'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { CollapsibleSection } from '@/components/ui/CollapsibleSection'
import { EmptyState } from '@/components/ui/EmptyState'
import { Checkbox, FileInput, Input, Select, Textarea } from '@/components/ui/Input'
import { Table } from '@/components/ui/Table'
import { useAuth } from '@/features/auth/useAuth'
import {
  useDecideProductOrder,
  useMarkOrderFulfilled,
  useProductOrdersAdmin,
  useProducts,
  useSaveProduct,
  type ProductOrderWithProduct,
} from '@/features/products/useProducts'
import { useSendAdminSupportReply } from '@/features/support/useSupportMessages'
import { paymentMethodLabels } from '@/lib/labels'
import { openReceipt, publicMediaUrl, uploadPublicMedia } from '@/lib/storage'
import { formatDateTimeAr, formatEgp, whatsappLink } from '@/lib/utils'
import type { EducationStage, PaymentStatus, Product, TargetAudience } from '@/types/db'

export function AdminProductsPage() {
  const { user } = useAuth()
  const { data: products = [] } = useProducts(true)
  const [formOpen, setFormOpen] = useState(false)
  const [orderFilter, setOrderFilter] = useState<PaymentStatus | 'all'>('pending')
  const { data: orders = [], isLoading: loadingOrders } = useProductOrdersAdmin(orderFilter)
  const { data: pendingOrdersAll = [] } = useProductOrdersAdmin('pending', true)
  const pendingOrdersCount = pendingOrdersAll.length
  const saveProduct = useSaveProduct()
  const decideOrder = useDecideProductOrder()
  const markFulfilled = useMarkOrderFulfilled()
  const sendReply = useSendAdminSupportReply()
  const [deliverOrder, setDeliverOrder] = useState<ProductOrderWithProduct | null>(null)
  const [acctEmail, setAcctEmail] = useState('')
  const [acctPassword, setAcctPassword] = useState('')
  const [acctNote, setAcctNote] = useState('')
  const [deliverSentMsg, setDeliverSentMsg] = useState('')

  const [editingId, setEditingId] = useState<string | undefined>()
  const [titleAr, setTitleAr] = useState('')
  const [descriptionAr, setDescriptionAr] = useState('')
  const [priceEgp, setPriceEgp] = useState('0')
  const [compareAt, setCompareAt] = useState('')
  const [deliveryNote, setDeliveryNote] = useState('سيتم إرسال الدعوة/التفعيل على بريدك الإلكتروني بعد مراجعة الإيصال.')
  const [isPublished, setIsPublished] = useState(true)
  const [isFeatured, setIsFeatured] = useState(false)
  const [coverFile, setCoverFile] = useState<File | null>(null)
  const [existingCover, setExistingCover] = useState<string | null>(null)
  const [targetAudience, setTargetAudience] = useState<TargetAudience>('all')
  const [targetStage, setTargetStage] = useState<EducationStage | ''>('')
  const [targetGrade, setTargetGrade] = useState('')
  const [tiers, setTiers] = useState<Array<{ label: string; price_egp: string }>>([])
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({})

  function startEdit(p: Product) {
    setEditingId(p.id)
    setTitleAr(p.title_ar)
    setDescriptionAr(p.description_ar)
    setPriceEgp(String(p.price_egp))
    setCompareAt(p.compare_at_price_egp ? String(p.compare_at_price_egp) : '')
    setDeliveryNote(p.delivery_note_ar)
    setIsPublished(p.is_published)
    setIsFeatured(p.is_featured)
    setExistingCover(p.cover_path)
    setCoverFile(null)
    setTargetAudience(p.target_audience ?? 'all')
    setTargetStage(p.target_stage ?? '')
    setTargetGrade(p.target_grade ? String(p.target_grade) : '')
    setTiers(
      Array.isArray(p.tiers)
        ? p.tiers.map((t) => ({ label: t.label, price_egp: String(t.price_egp) }))
        : [],
    )
  }

  function resetForm() {
    setEditingId(undefined)
    setTitleAr('')
    setDescriptionAr('')
    setPriceEgp('0')
    setCompareAt('')
    setDeliveryNote('سيتم إرسال الدعوة/التفعيل على بريدك الإلكتروني بعد مراجعة الإيصال.')
    setIsPublished(true)
    setIsFeatured(false)
    setExistingCover(null)
    setCoverFile(null)
    setTargetAudience('all')
    setTargetStage('')
    setTargetGrade('')
    setTiers([])
  }

  async function handleSaveProduct(e: FormEvent) {
    e.preventDefault()
    const coverPath = coverFile ? await uploadPublicMedia(coverFile, 'products') : existingCover
    const cleanTiers = tiers
      .filter((t) => t.label.trim().length > 0)
      .map((t) => ({ label: t.label.trim(), price_egp: Number(t.price_egp) || 0 }))
    await saveProduct.mutateAsync({
      id: editingId,
      title_ar: titleAr.trim(),
      description_ar: descriptionAr.trim(),
      price_egp: Number(priceEgp) || 0,
      compare_at_price_egp: compareAt ? Number(compareAt) : null,
      delivery_note_ar: deliveryNote.trim(),
      cover_path: coverPath,
      is_published: isPublished,
      is_featured: isFeatured,
      target_audience: targetAudience,
      target_stage: targetAudience === 'school_student' && targetStage ? targetStage : null,
      target_grade: targetGrade ? Number(targetGrade) : null,
      tiers: cleanTiers,
    })
    resetForm()
  }

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-navy-900">إدارة المنتجات الرقمية والطلبات</h1>

      <CollapsibleSection
        title={editingId ? 'تعديل منتج' : 'إضافة منتج جديد'}
        subtitle="اضغط هنا لفتح نموذج إضافة أو تعديل المنتج الرقمي"
        open={formOpen || Boolean(editingId)}
        onToggle={(next) => {
          setFormOpen(next)
          if (!next && editingId) setEditingId(undefined)
        }}
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="اسم المنتج (مثل: حساب Canva Pro)" required value={titleAr} onChange={(e) => setTitleAr(e.target.value)} />
            <Input label="السعر الحالي (ج.م)" type="number" min="0" step="0.01" required value={priceEgp} onChange={(e) => setPriceEgp(e.target.value)} dir="ltr" />
            <Input label="السعر قبل الخصم (اختياري)" type="number" min="0" step="0.01" value={compareAt} onChange={(e) => setCompareAt(e.target.value)} dir="ltr" />
            <Input label="رسالة التفعيل للعميل" value={deliveryNote} onChange={(e) => setDeliveryNote(e.target.value)} />
          </div>
          <Textarea label="الوصف" rows={2} value={descriptionAr} onChange={(e) => setDescriptionAr(e.target.value)} />
          <TargetAudienceFields
            audience={targetAudience}
            stage={targetStage}
            grade={targetGrade}
            onChange={(next) => {
              setTargetAudience(next.audience)
              setTargetStage(next.stage)
              setTargetGrade(next.grade)
            }}
          />
          <FileInput
            label="صورة المنتج (اختياري)"
            currentUrl={publicMediaUrl(existingCover)}
            file={coverFile}
            onChange={setCoverFile}
          />
          <div className="space-y-2 rounded-2xl border border-navy-100 bg-navy-50/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-navy-900">باقات / اختيارات المنتج (اختياري — مثل باقات ChatGPT أو دبلومة الأطفال)</p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setTiers((prev) => [...prev, { label: '', price_egp: priceEgp || '0' }])}
              >
                + إضافة باقة
              </Button>
            </div>
            {tiers.map((tier, idx) => (
              <div key={idx} className="grid gap-2 sm:grid-cols-[1fr_140px_auto] items-end">
                <Input
                  label={idx === 0 ? 'اسم الباقة' : undefined}
                  placeholder="مثال: باقة مشتركة (أنت + 3 أشخاص)"
                  value={tier.label}
                  onChange={(e) =>
                    setTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, label: e.target.value } : t)))
                  }
                />
                <Input
                  label={idx === 0 ? 'السعر (ج.م)' : undefined}
                  type="number"
                  min="0"
                  step="0.01"
                  dir="ltr"
                  value={tier.price_egp}
                  onChange={(e) =>
                    setTiers((prev) => prev.map((t, i) => (i === idx ? { ...t, price_egp: e.target.value } : t)))
                  }
                />
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={() => setTiers((prev) => prev.filter((_, i) => i !== idx))}
                >
                  حذف
                </Button>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-6">
            <Checkbox label="منشور للعملاء" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
            <Checkbox label="مميز في الصفحة الرئيسية" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
          </div>
          <div className="flex gap-2">
            <Button type="submit" loading={saveProduct.isPending}>
              {editingId ? 'حفظ التعديلات' : 'إضافة المنتج'}
            </Button>
            {editingId && <Button variant="outline" onClick={resetForm}>إلغاء</Button>}
          </div>
        </form>
      </CollapsibleSection>

      {products.length > 0 && (
        <CollapsibleSection
          title="المنتجات الرقمية المضافة"
          subtitle="عرض أو تعديل المنتجات الرقمية والأسعار وحالة النشر"
          badge={`${products.length} منتج`}
          icon={<Package className="h-5 w-5" />}
          defaultOpen={false}
        >
        <Table<Product>
          data={products}
          getRowKey={(r) => r.id}
          columns={[
            { key: 'title', header: 'المنتج', render: (r) => r.title_ar },
            { key: 'price', header: 'السعر', render: (r) => formatEgp(r.price_egp) },
            {
              key: 'status',
              header: 'الحالة',
              render: (r) => (
                <StatusBadge status={r.is_published ? 'approved' : 'cancelled'} label={r.is_published ? 'منشور' : 'مسودة'} />
              ),
            },
            {
              key: 'edit',
              header: 'تعديل',
              render: (r) => <Button size="sm" variant="outline" onClick={() => startEdit(r)}>تعديل</Button>,
            },
          ]}
        />
        </CollapsibleSection>
      )}

      <CollapsibleSection
        title="طلبات الشراء بالإيميل"
        subtitle="مراجعة إيصالات الشراء وتفعيل الطلبات وإرسال بيانات الحساب للعملاء"
        urgentCount={pendingOrdersCount}
        badge={`${orders.length} طلب`}
        icon={<ShoppingBag className="h-5 w-5" />}
        defaultOpen={false}
      >
        <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-end gap-3">
          <Select
            value={orderFilter}
            onChange={(e) => setOrderFilter(e.target.value as PaymentStatus | 'all')}
            options={[
              { value: 'pending', label: 'قيد المراجعة' },
              { value: 'approved', label: 'مقبولة' },
              { value: 'rejected', label: 'مرفوضة' },
              { value: 'all', label: 'الكل' },
            ]}
            className="w-40"
          />
        </div>

        {loadingOrders ? (
          <p className="text-sm text-navy-500">جاري تحميل الطلبات...</p>
        ) : orders.length === 0 ? (
          <EmptyState title="لا توجد طلبات في هذا القسم" />
        ) : (
          <Table<ProductOrderWithProduct>
            data={orders}
            getRowKey={(r) => r.id}
            columns={[
              {
                key: 'buyer',
                header: 'المشتري',
                render: (r) => (
                  <div className="space-y-0.5">
                    <p className="font-bold text-navy-950">{r.buyer_name}</p>
                    <p className="text-xs text-navy-600" dir="ltr">{r.buyer_email}</p>
                    {r.buyer_phone && <p className="text-xs text-navy-400" dir="ltr">{r.buyer_phone}</p>}
                    {r.buyer_phone && whatsappLink(r.buyer_phone) && (
                      <a
                        href={whatsappLink(r.buyer_phone, `مرحباً ${r.buyer_name}، بخصوص طلبك لـ ${r.products?.title_ar ?? 'المنتج الرقمي'} في أكاديمية EPT`)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block text-[11px] font-bold text-emerald-700 underline"
                      >
                        تواصل واتساب
                      </a>
                    )}
                  </div>
                ),
              },
              {
                key: 'product',
                header: 'المنتج / الباقة والملاحظات',
                render: (r) => (
                  <div className="space-y-1">
                    <p className="font-semibold text-navy-950">{r.products?.title_ar ?? '—'}</p>
                    {r.note && (
                      <p className="max-w-56 rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-950">
                        {r.note}
                      </p>
                    )}
                  </div>
                ),
              },
              {
                key: 'amount',
                header: 'التحويل',
                render: (r) => (
                  <div className="text-xs space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="font-bold text-sm text-navy-950">{formatEgp(r.amount_egp)}</p>
                      {Number(r.discount_egp) > 0 && (
                        <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800">
                          خصم: -{formatEgp(r.discount_egp)}
                        </span>
                      )}
                    </div>
                    <p>{paymentMethodLabels[r.method]}</p>
                    {r.sender_number && <p dir="ltr">من: {r.sender_number}</p>}
                    {r.transferred_at && <p>{formatDateTimeAr(r.transferred_at)}</p>}
                  </div>
                ),
              },
              {
                key: 'receipt',
                header: 'الإيصال',
                render: (r) => <Button size="sm" variant="outline" onClick={() => openReceipt(r.receipt_path)}>عرض</Button>,
              },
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
                          onClick={() => user && decideOrder.mutate({ id: r.id, status: 'approved', decidedBy: user.id })}
                        >
                          اعتماد
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() =>
                            user &&
                            decideOrder.mutate({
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
                  ) : r.status === 'approved' ? (
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        size="sm"
                        variant={r.fulfilled_at ? 'success' : 'gold'}
                        onClick={() => markFulfilled.mutate({ id: r.id, fulfilled: !r.fulfilled_at })}
                      >
                        {r.fulfilled_at ? 'تم إرسال الدعوة ✓' : 'تأكيد إرسال التفعيل'}
                      </Button>
                      {r.student_id ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setDeliverOrder(r)
                            setAcctEmail('')
                            setAcctPassword('')
                            setAcctNote('')
                            setDeliverSentMsg('')
                          }}
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          إرسال بيانات الحساب
                        </Button>
                      ) : r.buyer_email ? (
                        <a
                          href={`mailto:${r.buyer_email}?subject=${encodeURIComponent(
                            `تفعيل طلبك من أكاديمية EPT: ${r.products?.title_ar ?? ''}`,
                          )}&body=${encodeURIComponent(
                            `مرحباً ${r.buyer_name}،\nتم اعتماد طلبك للمنتج: ${r.products?.title_ar ?? ''}\n\nبيانات الدخول / التفعيل:\nالبريد الإلكتروني: \nكلمة المرور: \n\nمع تحيات أكاديمية EPT`,
                          )}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-navy-200 bg-white px-3 py-1.5 text-xs font-bold text-navy-800 hover:bg-navy-50"
                        >
                          إرسال التفعيل بالإيميل
                        </a>
                      ) : null}
                    </div>
                  ) : (
                    <span className="text-xs text-rose-600">{r.decision_reason || 'مرفوض'}</span>
                  ),
              },
            ]}
          />
        )}
        </div>
      </CollapsibleSection>

      {deliverOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-xs"
          onClick={() => setDeliverOrder(null)}
        >
          <div
            className="w-full max-w-md space-y-4 rounded-3xl border border-navy-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-navy-950">إرسال بيانات الحساب للطالب</h3>
              <button
                type="button"
                onClick={() => setDeliverOrder(null)}
                className="rounded-xl px-2 py-1 text-xs font-bold text-navy-500 hover:bg-navy-100"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-navy-600">
              الطالب: <strong>{deliverOrder.buyer_name}</strong> — المنتج:{' '}
              <strong>{deliverOrder.products?.title_ar}</strong>
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault()
                if (!user || !deliverOrder.student_id) return
                const lines = [
                  `تم تفعيل طلبك (${deliverOrder.products?.title_ar ?? 'المنتج الرقمي'}) بنجاح 🎉`,
                  acctEmail.trim() ? `البريد الإلكتروني: ${acctEmail.trim()}` : '',
                  acctPassword.trim() ? `كلمة المرور: ${acctPassword.trim()}` : '',
                  acctNote.trim() ? `ملاحظات: ${acctNote.trim()}` : '',
                ].filter(Boolean)
                await sendReply.mutateAsync({
                  adminId: user.id,
                  studentId: deliverOrder.student_id,
                  body: lines.join('\n'),
                })
                if (!deliverOrder.fulfilled_at) {
                  await markFulfilled.mutateAsync({ id: deliverOrder.id, fulfilled: true })
                }
                setDeliverSentMsg('تم إرسال البيانات في شات الطالب وإشعاره بنجاح ✓')
              }}
              className="space-y-3"
            >
              <Input
                label="إيميل الحساب (مثل: ChatGPT / Canva)"
                dir="ltr"
                placeholder="email@example.com"
                value={acctEmail}
                onChange={(e) => setAcctEmail(e.target.value)}
              />
              <Input
                label="كلمة المرور (Password)"
                dir="ltr"
                placeholder="********"
                value={acctPassword}
                onChange={(e) => setAcctPassword(e.target.value)}
              />
              <Textarea
                label="ملاحظة إضافية (اختياري)"
                rows={2}
                value={acctNote}
                onChange={(e) => setAcctNote(e.target.value)}
              />
              {deliverSentMsg && (
                <p className="rounded-xl bg-emerald-50 p-2.5 text-xs font-bold text-emerald-800">
                  {deliverSentMsg}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-1">
                <Button type="button" variant="outline" onClick={() => setDeliverOrder(null)}>
                  إغلاق
                </Button>
                <Button type="submit" variant="gold" loading={sendReply.isPending}>
                  إرسال للطالب في الشات
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
