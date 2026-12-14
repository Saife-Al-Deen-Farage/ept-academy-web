import { useState, type FormEvent } from 'react'
import { StatusBadge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import { useApplyInstructor, useMyInstructorApplication } from '@/features/community/useCommunity'
import { useDepartments } from '@/features/courses/useCourses'
import { getErrorMessage } from '@/lib/utils'

export function InstructorApplyPage() {
  const { user, profile } = useAuth()
  const { data: existing, isLoading } = useMyInstructorApplication(user?.id)
  const { data: departments = [] } = useDepartments()
  const apply = useApplyInstructor()

  const [fullName, setFullName] = useState(profile?.full_name ?? '')
  const [phone, setPhone] = useState(profile?.phone ?? '')
  const [departmentId, setDepartmentId] = useState('')
  const [specialtyAr, setSpecialtyAr] = useState('')
  const [bioAr, setBioAr] = useState('')
  const [err, setErr] = useState('')

  if (isLoading) return <p className="text-sm text-navy-500">جاري التحميل...</p>

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!user) return
    setErr('')
    try {
      await apply.mutateAsync({
        userId: user.id,
        fullName: fullName || profile?.full_name || '',
        phone: phone || profile?.phone || '',
        departmentId: departmentId || departments[0]?.id || null,
        specialtyAr,
        bioAr,
      })
    } catch (e) {
      setErr(getErrorMessage(e, 'تعذر إرسال الطلب'))
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-2xl font-bold text-navy-900">التقديم كمدرب / معلم بالأكاديمية</h1>

      {existing ? (
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-navy-950">تم إرسال طلبك</h2>
            <StatusBadge status={existing.status} />
          </div>
          <p className="text-sm text-navy-700">التخصص: {existing.specialty_ar}</p>
          {existing.decision_reason && <p className="text-xs text-rose-600">{existing.decision_reason}</p>}
        </Card>
      ) : (
        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input label="الاسم الكامل" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <Input label="رقم الهاتف" required value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" />
            <Select
              label="القسم"
              value={departmentId || departments[0]?.id || ''}
              onChange={(e) => setDepartmentId(e.target.value)}
              options={departments.map((d) => ({ value: d.id, label: d.name_ar }))}
            />
            <Input label="التخصص (مثل: برمجة بايثون أو لغة إنجليزية)" required value={specialtyAr} onChange={(e) => setSpecialtyAr(e.target.value)} />
            <Textarea label="نبذة عن خبرتك" rows={3} value={bioAr} onChange={(e) => setBioAr(e.target.value)} />
            {err && <p className="text-sm text-rose-600">{err}</p>}
            <Button type="submit" variant="gold" loading={apply.isPending}>إرسال طلب الانضمام كمدرب</Button>
          </form>
        </Card>
      )}
    </div>
  )
}
