import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle2, Mail, ShoppingBag } from 'lucide-react'
import { PromoCodeBox } from '@/components/PromoCodeBox'
import { Pill } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/EmptyState'
import { InteractiveCard } from '@/components/ui/Motion'
import { FileInput, Input, Select, Textarea } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import { discountPercent, usePlaceProductOrder, useProducts } from '@/features/products/useProducts'
import { useBankSettings } from '@/features/settings/useSettings'
import { paymentMethodLabels } from '@/lib/labels'
import { publicMediaUrl } from '@/lib/storage'
import { formatEgp, fromDateTimeLocal, getErrorMessage } from '@/lib/utils'
import type { PaymentMethod, Product, PromoCode } from '@/types/db'

export function ProductsPage() {
  const { user, profile } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const { data: products = [], isLoading } = useProducts(false)
  const { data: bank } = useBankSettings()
  const placeOrder = usePlaceProductOrder()

  const buyId = searchParams.get('buy')
  const selectedProduct: Product | null = products.find((p) => p.id === buyId) ?? null

  const [buyerName, setBuyerName] = useState('')
  const [buyerEmail, setBuyerEmail] = useState('')
  const [buyerPhone, setBuyerPhone] = useState('')
  const [amountEgp, setAmountEgp] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('vodafone_cash')
  const [senderNumber, setSenderNumber] = useState('')
  const [transferredAt, setTransferredAt] = useState('')
  const [note, setNote] = useState('')
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [appliedPromo, setAppliedPromo] = useState<PromoCode | null>(null)
  const [discountEgp, setDiscountEgp] = useState(0)
  const [error, setError] = useState('')
  const [submittedEmail, setSubmittedEmail] = useState('')

  useEffect(() => {
    if (profile) {
      setBuyerName((v) => v || profile.full_name)
      setBuyerPhone((v) => v || profile.phone)
    }
    if (user?.email) {
      setBuyerEmail((v) => v || user.email || '')
    }
  }, [profile, user])

  useEffect(() => {
    if (selectedProduct) {
      setAmountEgp(String(selectedProduct.price_egp))
      setAppliedPromo(null)
      setDiscountEgp(0)
      setSubmittedEmail('')
      setError('')
    }
  }, [selectedProduct])

  async function handleOrder(e: FormEvent) {
    e.preventDefault()
    if (!selectedProduct) return
    if (!receiptFile) {
      setError('يرجى إرفاق صورة إيصال التحويل')
      return
    }
    const numericAmount = Number(amountEgp)
    if (!numericAmount || numericAmount <= 0) {
      setError('يرجى إدخال المبلغ المدفوع')
      return
    }

    setError('')
    try {
      await placeOrder.mutateAsync({
        productId: selectedProduct.id,
        studentId: user?.id ?? null,
        buyerName,
        buyerEmail,
        buyerPhone,
        amountEgp: numericAmount,
        method,
        senderNumber,
        transferredAt: fromDateTimeLocal(transferredAt),
        receiptFile,
        note,
        promoCodeId: appliedPromo?.id ?? null,
        discountEgp,
      })
      setSubmittedEmail(buyerEmail.trim())
      setReceiptFile(null)
      setNote('')
    } catch (err) {
      setError(getErrorMessage(err, 'تعذر إرسال الطلب'))
    }
  }

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold text-navy-900">المنتجات والاشتراكات الرقمية</h1>
        <p className="text-sm text-navy-600">
          يمكنك الشراء مباشرة بإيميلك بدون إنشاء حساب، وسيصلك التفعيل على الإيميل بعد مراجعة الإيصال.
        </p>
      </div>

      {isLoading ? (
        <p className="text-sm text-navy-500">جاري تحميل المنتجات...</p>
      ) : products.length === 0 ? (
        <EmptyState title="لا توجد منتجات متاحة حالياً" />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => {
            const img = publicMediaUrl(product.cover_path)
            const pct = discountPercent(product.price_egp, product.compare_at_price_egp)
            const isSelected = selectedProduct?.id === product.id
            return (
              <InteractiveCard
                key={product.id}
                className={`flex flex-col justify-between gap-4 ${isSelected ? 'ring-2 ring-gold-400' : ''}`}
              >
                <div className="space-y-2.5">
                  {img && <img src={img} alt={product.title_ar} className="aspect-video w-full rounded-xl object-cover" />}
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-navy-950">{product.title_ar}</h2>
                    {pct && <Pill tone="gold">خصم {pct}%</Pill>}
                  </div>
                  <p className="text-sm text-navy-600">{product.description_ar}</p>
                </div>
                <div className="flex items-center justify-between border-t border-navy-50 pt-3">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-navy-900">{formatEgp(product.price_egp)}</span>
                    {product.compare_at_price_egp && (
                      <span className="text-xs text-navy-400 line-through">
                        {formatEgp(product.compare_at_price_egp)}
                      </span>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant={isSelected ? 'primary' : 'gold'}
                    onClick={() => setSearchParams({ buy: product.id })}
                  >
                    <ShoppingBag className="h-4 w-4" />
                    شراء
                  </Button>
                </div>
              </InteractiveCard>
            )
          })}
        </div>
      )}

      {selectedProduct && (
        <Card className="mx-auto max-w-2xl space-y-5 border-gold-300">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-navy-900">طلب شراء: {selectedProduct.title_ar}</h2>
              {selectedProduct.delivery_note_ar && (
                <p className="mt-1 text-xs text-navy-600">{selectedProduct.delivery_note_ar}</p>
              )}
            </div>
            <Button variant="ghost" size="sm" onClick={() => setSearchParams({})}>
              إغلاق
            </Button>
          </div>

          {submittedEmail ? (
            <div className="space-y-3 rounded-2xl bg-emerald-50 p-5 text-emerald-900">
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-5 w-5" />
                <span>تم استلام طلبك بنجاح!</span>
              </div>
              <p className="flex items-center gap-2 text-sm">
                <Mail className="h-4 w-4 shrink-0" />
                <span>
                  تابع بريدك الإلكتروني (<strong dir="ltr">{submittedEmail}</strong>)، سيصلك التفعيل أو الدعوة فور
                  مراجعة الإيصال واعتماده من الإدارة.
                </span>
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-xl bg-navy-50 p-4 text-xs text-navy-800 space-y-1">
                <p className="font-bold text-navy-900 mb-1">بيانات التحويل:</p>
                {bank?.vodafone_cash && <p>فودافون كاش: <strong dir="ltr">{bank.vodafone_cash}</strong></p>}
                {bank?.instapay && <p>إنستاباي: <strong dir="ltr">{bank.instapay}</strong></p>}
                {bank?.bank_name && <p>البنك: {bank.bank_name} — {bank.account_number}</p>}
              </div>

              <form onSubmit={handleOrder} className="space-y-4">
                <PromoCodeBox
                  basePrice={selectedProduct.price_egp}
                  target="product"
                  applied={appliedPromo}
                  onApply={(promo, disc) => {
                    setAppliedPromo(promo)
                    setDiscountEgp(disc)
                    setAmountEgp(String(Math.max(0, selectedProduct.price_egp - disc)))
                  }}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input
                    label="الاسم"
                    required
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                  />
                  <Input
                    label="البريد الإلكتروني (الذي سيصلك عليه التفعيل)"
                    type="email"
                    required
                    value={buyerEmail}
                    onChange={(e) => setBuyerEmail(e.target.value)}
                    dir="ltr"
                  />
                  <Input
                    label="رقم الهاتف"
                    type="tel"
                    value={buyerPhone}
                    onChange={(e) => setBuyerPhone(e.target.value)}
                    dir="ltr"
                  />
                  <Input
                    label="المبلغ المدفوع (ج.م)"
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={amountEgp}
                    onChange={(e) => setAmountEgp(e.target.value)}
                    dir="ltr"
                  />
                  <Select
                    label="طريقة الدفع"
                    value={method}
                    onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                    options={Object.entries(paymentMethodLabels).map(([value, label]) => ({ value, label }))}
                  />
                  <Input
                    label="الرقم المحول منه"
                    value={senderNumber}
                    onChange={(e) => setSenderNumber(e.target.value)}
                    dir="ltr"
                  />
                </div>

                <Input
                  label="تاريخ ووقت التحويل"
                  type="datetime-local"
                  value={transferredAt}
                  onChange={(e) => setTransferredAt(e.target.value)}
                  dir="ltr"
                />

                <FileInput
                  label="صورة إيصال التحويل"
                  required
                  accept="image/*,application/pdf"
                  file={receiptFile}
                  onChange={setReceiptFile}
                />

                <Textarea label="ملاحظة (اختياري)" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />

                {error && <p className="text-sm text-rose-600">{error}</p>}

                <Button type="submit" variant="gold" size="lg" className="w-full" loading={placeOrder.isPending}>
                  إرسال طلب الشراء والإيصال
                </Button>
              </form>
            </>
          )}
        </Card>
      )}
    </div>
  )
}
