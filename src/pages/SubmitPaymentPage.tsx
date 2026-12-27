import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Clock } from 'lucide-react'
import { PromoCodeBox } from '@/components/PromoCodeBox'
import { Button, ButtonLink } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { FileInput, Input, Select, Textarea } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import { useCourses } from '@/features/courses/useCourses'
import { useMyEnrollments } from '@/features/enrollments/useEnrollments'
import { coursePaymentSummary, useMyPayments, useSubmitPayment } from '@/features/payments/usePayments'
import { calculateDiscount, lookupPromoCode } from '@/features/promo/usePromoCodes'
import { useMyScholarshipEnrollments } from '@/features/scholarship/useScholarship'
import { useBankSettings } from '@/features/settings/useSettings'
import { installmentLabel, paymentMethodLabels } from '@/lib/labels'
import { extractInstaPayUrl, formatEgp, fromDateTimeLocal, getErrorMessage } from '@/lib/utils'
import type { PaymentMethod, PaymentPurpose, PromoCode } from '@/types/db'

export function SubmitPaymentPage() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { data: courses = [] } = useCourses(false)
  const { data: myEnrollments = [] } = useMyEnrollments(user?.id)
  const { data: myPayments = [] } = useMyPayments(user?.id)
  const { data: myScholarships = [] } = useMyScholarshipEnrollments(user?.id)
  const { data: bank } = useBankSettings()
  const submitPayment = useSubmitPayment()
  const submittingRef = useRef(false)

  const initialScholarshipId = searchParams.get('scholarshipId') ?? ''
  const initialPurpose: PaymentPurpose = initialScholarshipId ? 'scholarship' : 'course'
  const initialAmountParam = searchParams.get('amount') ?? ''
  const initialPromoParam = searchParams.get('promo') ?? ''

  const [purpose, setPurpose] = useState<PaymentPurpose>(initialPurpose)
  const [courseId, setCourseId] = useState(searchParams.get('courseId') ?? '')
  const [scholarshipId, setScholarshipId] = useState(initialScholarshipId)
  const [installmentNumber, setInstallmentNumber] = useState(searchParams.get('installment') ?? '1')
  const [amountEgp, setAmountEgp] = useState(initialAmountParam)
  const [method, setMethod] = useState<PaymentMethod>('vodafone_cash')
  const [senderNumber, setSenderNumber] = useState('')
  const [transferredAt, setTransferredAt] = useState('')
  const [note, setNote] = useState('')
  const [receiptFile, setReceiptFile] = useState<File | null>(null)
  const [appliedPromo, setAppliedPromo] = useState<PromoCode | null>(null)
  const [discountEgp, setDiscountEgp] = useState(0)
  const [depositSelected, setDepositSelected] = useState(Number(initialAmountParam) === 200)
  const [error, setError] = useState('')

  const openScholarships = myScholarships.filter((s) => s.status === 'pending' || s.status === 'approved')
  const chosenScholarship = openScholarships.find((s) => s.id === scholarshipId) ?? openScholarships[0]
  const selectedCourse = courses.find((c) => c.id === courseId)
  const existingEnrollment = myEnrollments.find(
    (e) => e.course_id === courseId && (e.status === 'pending' || e.status === 'approved'),
  )
  const discountedCoursePrice = selectedCourse ? Math.max(1, selectedCourse.price_egp - discountEgp) : 0
  const autoPromoCode =
    initialPromoParam ||
    existingEnrollment?.promo_code ||
    profile?.signup_promo_code ||
    (typeof window !== 'undefined' ? window.localStorage.getItem('ept_pending_promo_code') ?? '' : '')
  const autoTriedCourseRef = useRef<string>('')
  const selectedCoursePaySum =
    purpose === 'course' && selectedCourse && selectedCourse.price_egp > 0
      ? coursePaymentSummary(
          myPayments,
          selectedCourse.id,
          selectedCourse.price_egp,
          existingEnrollment?.discount_egp ?? 0,
        )
      : null
  const promoAlreadyUsedInPayments = Boolean(selectedCoursePaySum?.hasAppliedPaymentDiscount)
  const alreadySubmittedCash =
    (selectedCoursePaySum?.paidCash ?? 0) + (selectedCoursePaySum?.pendingCash ?? 0)
  const isFullyPaidCourse = Boolean(
    purpose === 'course' &&
      selectedCourse &&
      selectedCourse.price_egp > 0 &&
      selectedCoursePaySum &&
      selectedCoursePaySum.remaining <= 0,
  )
  const effectivePayableCoursePrice =
    selectedCoursePaySum && alreadySubmittedCash > 0
      ? selectedCoursePaySum.remainingAfterPending
      : discountedCoursePrice
  const hasFullPendingForCourse = Boolean(
    selectedCoursePaySum &&
      selectedCoursePaySum.remaining > 0 &&
      selectedCoursePaySum.hasPending &&
      selectedCoursePaySum.remainingAfterPending <= 0,
  )

  useEffect(() => {
    if (
      purpose !== 'course' ||
      !autoPromoCode ||
      appliedPromo ||
      promoAlreadyUsedInPayments ||
      isFullyPaidCourse ||
      !selectedCourse ||
      selectedCourse.price_egp <= 0
    ) {
      return
    }
    const key = `${selectedCourse.id}:${autoPromoCode.toUpperCase()}`
    if (autoTriedCourseRef.current === key) return
    autoTriedCourseRef.current = key
    lookupPromoCode(autoPromoCode, 'course', selectedCourse.id)
      .then((promo) => {
        const disc = calculateDiscount(selectedCourse.price_egp, promo)
        const afterDisc = Math.max(0, selectedCourse.price_egp - disc)
        const remAfterDisc = Math.max(0, afterDisc - alreadySubmittedCash)
        setAppliedPromo(promo)
        setDiscountEgp(disc)
        if (depositSelected && alreadySubmittedCash === 0 && remAfterDisc > 200) {
          setAmountEgp('200')
        } else {
          setDepositSelected(false)
          setAmountEgp(String(remAfterDisc > 0 ? remAfterDisc : afterDisc))
        }
      })
      .catch(() => {})
  }, [
    purpose,
    autoPromoCode,
    selectedCourse?.id,
    appliedPromo,
    promoAlreadyUsedInPayments,
    isFullyPaidCourse,
    alreadySubmittedCash,
    depositSelected,
  ])

  useEffect(() => {
    if (
      purpose === 'course' &&
      promoAlreadyUsedInPayments &&
      selectedCoursePaySum &&
      selectedCoursePaySum.remainingAfterPending > 0
    ) {
      if (!amountEgp || Number(amountEgp) > selectedCoursePaySum.remainingAfterPending) {
        setDepositSelected(false)
        setAmountEgp(String(selectedCoursePaySum.remainingAfterPending))
      }
    }
  }, [purpose, promoAlreadyUsedInPayments, selectedCoursePaySum?.remainingAfterPending, amountEgp])

  function handleCourseChange(nextCourseId: string) {
    setCourseId(nextCourseId)
    setAppliedPromo(null)
    setDiscountEgp(0)
    setDepositSelected(false)
    const found = courses.find((c) => c.id === nextCourseId)
    if (found && found.price_egp > 0) {
      const enr = myEnrollments.find(
        (e) => e.course_id === nextCourseId && (e.status === 'pending' || e.status === 'approved'),
      )
      const paySum = coursePaymentSummary(myPayments, nextCourseId, found.price_egp, enr?.discount_egp ?? 0)
      setAmountEgp(String(paySum.remainingAfterPending > 0 ? paySum.remainingAfterPending : found.price_egp))
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!user || submittingRef.current || submitPayment.isPending) return
    if (!receiptFile) {
      setError('يرجى إرفاق صورة الإيصال')
      return
    }
    const numericAmount = Number(amountEgp)
    if (!numericAmount || numericAmount <= 0) {
      setError('يرجى إدخال مبلغ صحيح')
      return
    }

    let target:
      | { purpose: 'course'; courseId: string }
      | { purpose: 'scholarship'; scholarshipEnrollmentId: string; installmentNumber: number }

    if (purpose === 'scholarship') {
      const targetId = scholarshipId || chosenScholarship?.id
      if (!targetId) {
        setError('يرجى اختيار طلب المنحة أولاً')
        return
      }
      target = {
        purpose: 'scholarship',
        scholarshipEnrollmentId: targetId,
        installmentNumber: Number(installmentNumber) || 1,
      }
    } else {
      if (!courseId) {
        setError('يرجى اختيار الدورة')
        return
      }
      if (
        selectedCourse?.require_invite_code &&
        !appliedPromo &&
        !promoAlreadyUsedInPayments &&
        !existingEnrollment?.promo_code
      ) {
        setError('لكي يتم تفعيل الاشتراك في هذا الحدث يجب إدخال وتطبيق كود الدعوة الخاص بليدر الدفعة أولاً.')
        return
      }
      target = { purpose: 'course', courseId }
    }

    setError('')
    submittingRef.current = true
    let succeeded = false
    try {
      await submitPayment.mutateAsync({
        studentId: user.id,
        target,
        amountEgp: numericAmount,
        method,
        senderNumber,
        transferredAt: fromDateTimeLocal(transferredAt),
        receiptFile,
        note,
        promoCodeId: appliedPromo?.id ?? null,
        discountEgp,
      })
      succeeded = true
      navigate(purpose === 'scholarship' ? '/student/scholarship' : '/student/payments', {
        state: { justSubmitted: true },
      })
    } catch (err) {
      setError(getErrorMessage(err, 'حدث خطأ أثناء إرسال الإيصال'))
    } finally {
      if (!succeeded) {
        submittingRef.current = false
      }
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold text-navy-900">إرسال إيصال دفع</h1>

      <Card tone="gold" className="space-y-2">
        <h2 className="text-base font-bold text-navy-950">بيانات التحويل المعتمدة</h2>
        <div className="grid gap-2 text-sm text-navy-800 sm:grid-cols-2">
          <p>
            رقم الهاتف / فودافون كاش للتحويل:{' '}
            <strong dir="ltr">{bank?.vodafone_cash || '01003164911'}</strong>
          </p>
          <p className="flex flex-wrap items-center gap-2">
            <span>إنستاباي:</span>
            {(() => {
              const ipnUrl = extractInstaPayUrl(bank?.instapay)
              if (ipnUrl) {
                return (
                  <a
                    href={ipnUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-[#6D28D9] px-3 py-1 text-xs font-bold text-white shadow-xs hover:opacity-90"
                  >
                    الدفع عبر تطبيق InstaPay ↗
                  </a>
                )
              }
              return <strong dir="ltr">{bank?.instapay || 'غير محدد بعد'}</strong>
            })()}
          </p>
          <p>البنك: {bank?.bank_name || 'غير محدد بعد'}</p>
          <p>اسم الحساب: {bank?.account_name || 'غير محدد بعد'}</p>
          <p>رقم الحساب: <span dir="ltr">{bank?.account_number || 'غير محدد بعد'}</span></p>
          <p>IBAN: <span dir="ltr">{bank?.iban || 'غير محدد بعد'}</span></p>
        </div>
      </Card>

      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          {openScholarships.length > 0 && (
            <Select
              label="نوع الدفع"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value as PaymentPurpose)}
              options={[
                { value: 'course', label: 'رسوم دورة تدريبية' },
                { value: 'scholarship', label: 'قسط المنحة الشاملة' },
              ]}
            />
          )}

          {purpose === 'course' ? (
            <div className="space-y-3">
              <Select
                label="الدورة"
                required
                placeholder="اختر الدورة..."
                value={courseId}
                onChange={(e) => handleCourseChange(e.target.value)}
                options={courses.map((c) => ({ value: c.id, label: c.title_ar }))}
              />
              {isFullyPaidCourse && selectedCoursePaySum && (
                <div className="space-y-2.5 rounded-2xl border-2 border-emerald-400 bg-emerald-50 p-4 text-xs text-emerald-950">
                  <div className="flex items-center gap-2 font-extrabold text-sm text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                    <span>
                      تم سداد واعتماد رسوم هذه الدورة بالكامل ({formatEgp(selectedCoursePaySum.paidCash)}) ✓ — لا توجد مبالغ متبقية عليك!
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <ButtonLink to="/certificates" size="sm" variant="gold">
                      دخول الامتحان والشهادة 🎓
                    </ButtonLink>
                    <ButtonLink to="/student/courses" size="sm" variant="outline">
                      دوراتي
                    </ButtonLink>
                  </div>
                </div>
              )}
              {hasFullPendingForCourse && selectedCoursePaySum && (
                <div className="space-y-2 rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-xs text-amber-950">
                  <div className="flex items-center gap-2 font-bold text-amber-800">
                    <Clock className="h-4 w-4 shrink-0 text-amber-700" />
                    <span>
                      لقد أرسلت بالفعل إيصال سداد لهذه الدورة بمبلغ {formatEgp(selectedCoursePaySum.pendingCash)} وهو الآن قيد مراجعة الإدارة في انتظار تأكيد تسديد الرسوم.
                    </span>
                  </div>
                  <ButtonLink to="/student/payments" size="sm" variant="outline">
                    متابعة حالة الإيصال
                  </ButtonLink>
                </div>
              )}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <Select
                label="المنحة"
                value={scholarshipId || chosenScholarship?.id || ''}
                onChange={(e) => setScholarshipId(e.target.value)}
                options={openScholarships.map((s) => ({
                  value: s.id,
                  label: s.scholarship_programs?.title_ar ?? 'المنحة الشاملة',
                }))}
              />
              <Select
                label="رقم القسط"
                value={installmentNumber}
                onChange={(e) => setInstallmentNumber(e.target.value)}
                options={Array.from({ length: chosenScholarship?.installments_count ?? 4 }, (_, i) => ({
                  value: String(i + 1),
                  label: installmentLabel(i + 1),
                }))}
              />
            </div>
          )}

          {promoAlreadyUsedInPayments && selectedCoursePaySum && !isFullyPaidCourse ? (
            <div className="space-y-1 rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-950">
              <p className="font-extrabold text-emerald-900">
                كود الدعوة/الخصم مفعّل بالفعل على هذه الدورة (السعر بعد الخصم:{' '}
                {formatEgp(selectedCoursePaySum.netCoursePrice)} بدلاً من{' '}
                {formatEgp(selectedCourse?.price_egp ?? 0)})
              </p>
              <p className="font-bold leading-relaxed">
                تم اعتماد سداد: {formatEgp(selectedCoursePaySum.paidCash)}
                {selectedCoursePaySum.pendingCash > 0
                  ? ` • قيد المراجعة: ${formatEgp(selectedCoursePaySum.pendingCash)}`
                  : ''}
                {' '}• المتبقي عليك الآن: {formatEgp(selectedCoursePaySum.remainingAfterPending)}.
              </p>
            </div>
          ) : (
            <>
              <PromoCodeBox
                basePrice={
                  purpose === 'course' && selectedCourse?.price_egp
                    ? selectedCourse.price_egp
                    : Number(amountEgp) + discountEgp || 0
                }
                target={purpose === 'scholarship' ? 'scholarship' : 'course'}
                courseId={purpose === 'course' ? courseId || null : null}
                required={Boolean(
                  purpose === 'course' &&
                    selectedCourse?.require_invite_code &&
                    !existingEnrollment?.promo_code,
                )}
                applied={appliedPromo}
                onApply={(promo, disc) => {
                  if (!promo) {
                    setAppliedPromo(null)
                    setDiscountEgp(0)
                    if (!depositSelected && purpose === 'course' && selectedCourse?.price_egp) {
                      const rem = Math.max(0, selectedCourse.price_egp - alreadySubmittedCash)
                      setAmountEgp(String(rem > 0 ? rem : selectedCourse.price_egp))
                    }
                    return
                  }
                  const base =
                    purpose === 'course' && selectedCourse?.price_egp
                      ? selectedCourse.price_egp
                      : Number(amountEgp) + discountEgp || 0
                  const afterDisc = base > 0 ? Math.max(1, base - disc) : 0
                  const remAfterDisc =
                    purpose === 'course' ? Math.max(0, afterDisc - alreadySubmittedCash) : afterDisc
                  setAppliedPromo(promo)
                  setDiscountEgp(disc)
                  if (depositSelected && purpose === 'course' && alreadySubmittedCash === 0 && remAfterDisc > 200) {
                    setAmountEgp('200')
                  } else {
                    setDepositSelected(false)
                    if (base > 0) setAmountEgp(String(remAfterDisc > 0 ? remAfterDisc : afterDisc))
                  }
                }}
              />
              {purpose === 'course' && appliedPromo && alreadySubmittedCash > 0 && selectedCourse && (
                <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-3 text-xs font-bold leading-relaxed text-emerald-900">
                  تم تطبيق كود <span dir="ltr">{appliedPromo.code}</span> (خصم {formatEgp(discountEgp)} → الإجمالي{' '}
                  {formatEgp(discountedCoursePrice)}) • وبما أنك سددت {formatEgp(alreadySubmittedCash)} مسبقاً، المتبقي عليك الآن هو{' '}
                  {formatEgp(Math.max(0, discountedCoursePrice - alreadySubmittedCash))} فقط.
                </div>
              )}
            </>
          )}

          {appliedPromo?.code?.toUpperCase() === 'UPPERVIBE' &&
            purpose === 'course' &&
            Number(selectedCourse?.price_egp) === 360 && (
            <div className="space-y-1.5 rounded-2xl border-2 border-emerald-400 bg-emerald-50/90 p-4 text-xs text-emerald-950 shadow-xs">
              <p className="text-sm font-extrabold text-emerald-900">
                🎉 تفاصيل باقة كود UPPERVIBE:
              </p>
              <p className="leading-relaxed">
                • <strong>180 ج.م</strong> لحضور الورشة (3 سيشنز أونلاين) +{' '}
                <strong>70 ج.م</strong> ثمن طلب الشهادة المعتمدة بعد الامتحان النهائي (الإجمالي 250 ج.م).
              </p>
              <p className="leading-relaxed">
                • تشمل الشهادة: <strong>رقم تحقق ID + رمز QR Code</strong> + إمكانية{' '}
                <strong>المشاركة المباشرة على LinkedIn</strong> +{' '}
                <strong>اشتراك Canva Pro لمدة سنة</strong>.
              </p>
            </div>
          )}

          {purpose === 'course' && selectedCourse && alreadySubmittedCash === 0 && effectivePayableCoursePrice > 200 && (
            <div className="space-y-2 rounded-2xl border border-gold-300 bg-gold-50/70 p-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-navy-900">اختر مبلغ الدفع:</span>
                <button
                  type="button"
                  onClick={() => {
                    setDepositSelected(true)
                    setAmountEgp('200')
                  }}
                  className={`rounded-xl px-3 py-1.5 font-extrabold transition ${
                    depositSelected || Number(amountEgp) === 200
                      ? 'bg-gold-500 text-navy-950 shadow-xs'
                      : 'border border-navy-200 bg-white text-navy-800 hover:bg-navy-50'
                  }`}
                >
                  دفع ديبوزيت حجز (200 ج.م)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDepositSelected(false)
                    setAmountEgp(String(discountedCoursePrice))
                  }}
                  className={`rounded-xl px-3 py-1.5 font-extrabold transition ${
                    !depositSelected && Number(amountEgp) !== 200
                      ? 'bg-navy-900 text-white shadow-xs'
                      : 'border border-navy-200 bg-white text-navy-800 hover:bg-navy-50'
                  }`}
                >
                  {appliedPromo
                    ? `المبلغ الكامل بعد الخصم (${formatEgp(discountedCoursePrice)})`
                    : `المبلغ الكامل (${formatEgp(selectedCourse.price_egp)})`}
                </button>
              </div>
              {appliedPromo && (
                <p className="font-semibold text-emerald-800">
                  {depositSelected || Number(amountEgp) === 200
                    ? `خصم كود ${appliedPromo.code}: -${formatEgp(discountEgp)} → الإجمالي ${formatEgp(discountedCoursePrice)} (تدفع 200 ج.م الآن ويتبقى عليك ${formatEgp(Math.max(0, discountedCoursePrice - 200))} لاحقاً).`
                    : `خصم كود ${appliedPromo.code}: -${formatEgp(discountEgp)} → الإجمالي النهائي ${formatEgp(discountedCoursePrice)} بدلاً من ${formatEgp(selectedCourse.price_egp)}.`}
                </p>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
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
            <Input
              label="تاريخ ووقت التحويل"
              type="datetime-local"
              value={transferredAt}
              onChange={(e) => setTransferredAt(e.target.value)}
              dir="ltr"
            />
          </div>

          <FileInput
            label="صورة الإيصال"
            required
            accept="image/*,application/pdf"
            file={receiptFile}
            onChange={setReceiptFile}
          />

          <Textarea
            label="ملاحظات (اسم الليدر / الكلية، أو إيميل تفعيل Canva Pro إن كان مختلفاً)"
            placeholder="مثال: عن طريق الليدر / الكلية ... أو إيميل تفعيل Canva Pro: name@gmail.com"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />

          {error && <p className="text-sm text-rose-600">{error}</p>}

          <Button
            type="submit"
            variant="gold"
            size="lg"
            className="w-full"
            loading={submitPayment.isPending}
            disabled={submitPayment.isPending}
          >
            إرسال الإيصال للمراجعة
          </Button>
        </form>
      </Card>
    </div>
  )
}
