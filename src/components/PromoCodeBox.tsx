import { useEffect, useState } from 'react'
import { Tag } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { calculateDiscount, lookupPromoCode } from '@/features/promo/usePromoCodes'
import { formatEgp, getErrorMessage } from '@/lib/utils'
import type { PromoCode, PromoTarget } from '@/types/db'

interface PromoCodeBoxProps {
  basePrice: number
  target: PromoTarget
  courseId?: string | null
  required?: boolean
  label?: string
  placeholder?: string
  applied: PromoCode | null
  onApply: (promo: PromoCode | null, discount: number) => void
}

export function PromoCodeBox({
  basePrice,
  target,
  courseId,
  required = false,
  label,
  placeholder,
  applied,
  onApply,
}: PromoCodeBoxProps) {
  const [codeInput, setCodeInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!applied) {
      setError('')
    }
  }, [applied, target, courseId])

  async function handleCheck() {
    setError('')
    setLoading(true)
    try {
      const promo = await lookupPromoCode(codeInput, target, courseId)
      const discount = calculateDiscount(basePrice, promo)
      onApply(promo, discount)
    } catch (err) {
      onApply(null, 0)
      setError(getErrorMessage(err, 'كود غير صالح'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={`space-y-2 rounded-xl p-3 ${
        required
          ? 'border-2 border-gold-400 bg-gold-50/70'
          : 'border border-navy-100 bg-navy-50/40'
      }`}
    >
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <Input
            label={
              label ??
              (required
                ? 'كود الدعوة من ليدر الدفعة (مطلوب لتفعيل الاشتراك) *'
                : 'كود الخصم / المسوّق (اختياري)')
            }
            placeholder={placeholder ?? (required ? 'أدخل كود الدعوة من الليدر' : 'مثال: EPT10')}
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                void handleCheck()
              }
            }}
            dir="ltr"
          />
        </div>
        <Button type="button" variant={required ? 'gold' : 'outline'} size="md" loading={loading} onClick={handleCheck}>
          <Tag className="h-4 w-4" />
          تطبيق
        </Button>
      </div>
      {applied && (
        <div className="flex items-center justify-between text-xs font-semibold text-emerald-700">
          <span>
            تم تطبيق كود {applied.code} — خصم {formatEgp(calculateDiscount(basePrice, applied))}
          </span>
          <button
            type="button"
            onClick={() => {
              setCodeInput('')
              onApply(null, 0)
            }}
            className="underline text-rose-600"
          >
            إزالة
          </button>
        </div>
      )}
      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  )
}
