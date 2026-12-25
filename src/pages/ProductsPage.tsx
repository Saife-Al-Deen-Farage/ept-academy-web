import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, Mail, ShoppingBag, X } from 'lucide-react'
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
import { extractInstaPayUrl, formatEgp, fromDateTimeLocal, getErrorMessage } from '@/lib/utils'
import type { PaymentMethod, Product, PromoCode } from '@/types/db'

export function ProductsPage() {
  const { user, profile } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const { data: products = [], isLoading } = useProducts(false)
  const { data: bank } = useBankSettings()
  const placeOrder = usePlaceProductOrder()

  const buyId = searchParams.get('buy')
  const requestedTierParam = searchParams.get('tier')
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
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({})
  const [selectedTierIdx, setSelectedTierIdx] = useState(0)

  const productTiers = Array.isArray(selectedProduct?.tiers) ? selectedProduct.tiers : []
  const activeTier = productTiers[selectedTierIdx] ?? null
  const activeBasePrice = activeTier ? activeTier.price_egp : (selectedProduct?.price_egp ?? 0)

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
      const tiers = Array.isArray(selectedProduct.tiers) ? selectedProduct.tiers : []
      const parsedIdx = requestedTierParam !== null ? Number(requestedTierParam) : 0
      const safeIdx = Number.isInteger(parsedIdx) && parsedIdx >= 0 && parsedIdx < tiers.length ? parsedIdx : 0
      const initialPrice = tiers.length > 0 ? tiers[safeIdx].price_egp : selectedProduct.price_egp
      setSelectedTierIdx(safeIdx)
      setAmountEgp(String(initialPrice))
      setAppliedPromo(null)
      setDiscountEgp(0)
      setSubmittedEmail('')
      setError('')
    }
  }, [selectedProduct, requestedTierParam])

  useEffect(() => {
    if (!selectedProduct) return
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') setSearchParams({})
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedProduct, setSearchParams])

  async function handleOrder(e: FormEvent) {
    e.preventDefault()
    if (!selectedProduct) return
    if (buyerName.trim().length < 2) {
      setError('يرجى إدخال الاسم بشكل صحيح (حرفان على الأقل)')
      return
    }
    if (!receiptFile) {
      setError('يرجى إرفاق صورة إيصال التحويل')
      return
    }
    const numericAmount = Number(amountEgp)
    if (!numericAmount || numericAmount <= 0) {
      setError('يرجى إدخال المبلغ المدفوع')
      return
    }

    const finalNote = activeTier
      ? `[الباقة: ${activeTier.label}]${note.trim() ? ` — ${note.trim()}` : ''}`
      : note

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
        note: finalNote,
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
                  {img && <img src={img} alt={product.title_ar} className="max-h-60 w-full rounded-xl bg-navy-950/5 object-contain" />}
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-navy-950">{product.title_ar}</h2>
                    {pct && <Pill tone="gold">خصم {pct}%</Pill>}
                  </div>
                  <div className="space-y-1.5">
                    <p
                      className={`text-sm leading-relaxed text-navy-600 whitespace-pre-line ${
                        expandedIds[product.id] ? '' : 'line-clamp-3'
                      }`}
                    >
                      {product.description_ar}
                    </p>
                    {(product.description_ar?.length ?? 0) > 110 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedIds((prev) => ({ ...prev, [product.id]: !prev[product.id] }))
                        }
                        className="text-xs font-bold text-navy-700 underline-offset-4 hover:text-navy-950 hover:underline"
                      >
                        {expandedIds[product.id] ? 'إخفاء التفاصيل' : 'قراءة المزيد من التفاصيل'}
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-navy-50 pt-3">
                  <div className="flex items-center gap-2">
                    <span className="text-base font-bold text-navy-900">
                      {Array.isArray(product.tiers) && product.tiers.length > 0
                        ? `تبدأ من ${formatEgp(product.price_egp)}`
                        : formatEgp(product.price_egp)}
                    </span>
                    {Array.isArray(product.tiers) && product.tiers.length > 0 && (
                      <Pill tone="approved">{product.tiers.length} باقات</Pill>
                    )}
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

      <AnimatePresence>
        {selectedProduct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSearchParams({})}
            className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl shadow-2xl"
            >
              <Card className="space-y-5 border-gold-300 bg-white">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-navy-900">طلب شراء: {selectedProduct.title_ar}</h2>
                    {selectedProduct.delivery_note_ar && (
                      <p className="mt-1 text-xs text-navy-600">{selectedProduct.delivery_note_ar}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="إغلاق"
                    onClick={() => setSearchParams({})}
                    className="rounded-xl p-1.5 text-navy-500 transition hover:bg-navy-50 hover:text-navy-900"
                  >
                    <X className="h-5 w-5" />
                  </button>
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
                    <div className="space-y-1 rounded-xl bg-navy-50 p-4 text-xs text-navy-800">
                      <p className="mb-1 font-bold text-navy-900">بيانات التحويل:</p>
                      <p>
                        رقم الهاتف / فودافون كاش للتحويل:{' '}
                        <strong dir="ltr">{bank?.vodafone_cash || '01003164911'}</strong>
                      </p>
                      {bank?.instapay && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span>إنستاباي:</span>
                          {extractInstaPayUrl(bank.instapay) ? (
                            <a
                              href={extractInstaPayUrl(bank.instapay)!}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-[#6D28D9] px-2.5 py-1 text-[11px] font-bold text-white hover:opacity-90"
                            >
                              الدفع عبر تطبيق InstaPay ↗
                            </a>
                          ) : (
                            <strong dir="ltr">{bank.instapay}</strong>
                          )}
                        </div>
                      )}
                      {bank?.bank_name && (
                        <p>
                          البنك: {bank.bank_name} — {bank.account_number}
                        </p>
                      )}
                    </div>

                    <form onSubmit={handleOrder} className="space-y-4">
                      {productTiers.length > 0 && (
                        <div className="space-y-2 rounded-2xl border border-gold-300 bg-gold-50/50 p-4">
                          <p className="text-xs font-bold text-navy-950">اختر الباقة المناسبة لك:</p>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {productTiers.map((tier, idx) => (
                              <button
                                key={tier.label}
                                type="button"
                                onClick={() => {
                                  setSelectedTierIdx(idx)
                                  setAppliedPromo(null)
                                  setDiscountEgp(0)
                                  setAmountEgp(String(tier.price_egp))
                                }}
                                className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-right text-xs transition ${
                                  selectedTierIdx === idx
                                    ? 'border-gold-500 bg-gold-100 font-bold text-navy-950 ring-2 ring-gold-300'
                                    : 'border-navy-200 bg-white text-navy-800 hover:border-gold-300'
                                }`}
                              >
                                <span>{tier.label}</span>
                                <span className="shrink-0 font-extrabold text-navy-950">
                                  {formatEgp(tier.price_egp)}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      <PromoCodeBox
                        basePrice={activeBasePrice}
                        target="product"
                        applied={appliedPromo}
                        onApply={(promo, disc) => {
                          setAppliedPromo(promo)
                          setDiscountEgp(disc)
                          setAmountEgp(String(Math.max(1, activeBasePrice - disc)))
                        }}
                      />
                      <div className="grid gap-4 sm:grid-cols-2">
                        <Input
                          label="الاسم"
                          required
                          minLength={2}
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
                          pattern="[0-9+]*"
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
                          type="tel"
                          maxLength={20}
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
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
