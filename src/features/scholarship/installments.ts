import type { Payment, PaymentStatus } from '@/types/db'

export interface InstallmentRow {
  number: number
  amount: number
  /** Latest payment submitted for this installment (if any). */
  payment: Pick<Payment, 'id' | 'status' | 'amount_egp' | 'submitted_at' | 'decision_reason'> | null
  state: 'paid' | 'pending' | 'rejected' | 'due'
}

/**
 * Split a total into N installments. Amounts are whole pounds; any remainder
 * is added to the first installment so the sum always equals the total.
 */
export function splitInstallments(total: number, count: number): number[] {
  if (count <= 0) return []
  const base = Math.floor(total / count)
  const remainder = Math.round((total - base * count) * 100) / 100
  return Array.from({ length: count }, (_, i) => (i === 0 ? base + remainder : base))
}

export function buildInstallmentSchedule(
  total: number,
  count: number,
  payments: Array<
    Pick<Payment, 'id' | 'status' | 'amount_egp' | 'submitted_at' | 'decision_reason' | 'installment_number'>
  >
): InstallmentRow[] {
  const amounts = splitInstallments(total, count)
  return amounts.map((amount, index) => {
    const number = index + 1
    const forThis = payments
      .filter((p) => p.installment_number === number)
      .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))
    const pick = (status: PaymentStatus) => forThis.find((p) => p.status === status) ?? null
    const payment = pick('approved') ?? pick('pending') ?? forThis[0] ?? null

    let state: InstallmentRow['state'] = 'due'
    if (payment?.status === 'approved') state = 'paid'
    else if (payment?.status === 'pending') state = 'pending'
    else if (payment?.status === 'rejected') state = 'rejected'

    return { number, amount, payment, state }
  })
}

export function summarizeInstallments(rows: InstallmentRow[]) {
  const paidRows = rows.filter((r) => r.state === 'paid')
  const paidAmount = paidRows.reduce((sum, r) => sum + Number(r.payment?.amount_egp ?? 0), 0)
  const total = rows.reduce((sum, r) => sum + r.amount, 0)
  return {
    paidCount: paidRows.length,
    totalCount: rows.length,
    paidAmount,
    remainingAmount: Math.max(total - paidAmount, 0),
    nextDue: rows.find((r) => r.state === 'due' || r.state === 'rejected') ?? null,
  }
}

export function ageFromBirthDate(birthDate: string | null | undefined, at = new Date()): number | null {
  if (!birthDate) return null
  const birth = new Date(birthDate)
  if (Number.isNaN(birth.getTime())) return null
  let age = at.getFullYear() - birth.getFullYear()
  const m = at.getMonth() - birth.getMonth()
  if (m < 0 || (m === 0 && at.getDate() < birth.getDate())) age--
  return age
}
