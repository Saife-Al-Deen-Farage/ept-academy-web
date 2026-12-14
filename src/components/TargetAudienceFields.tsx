import { Select } from '@/components/ui/Input'
import { educationStageLabels, gradeLabel, gradesPerStage } from '@/lib/labels'
import type { EducationStage, TargetAudience } from '@/types/db'

const audienceOptions: Array<{ value: TargetAudience; label: string }> = [
  { value: 'all', label: 'الجميع (كل الزوار والطلاب)' },
  { value: 'school_student', label: 'طلاب المدارس فقط' },
  { value: 'university_student', label: 'طلاب الجامعات فقط' },
  { value: 'graduate', label: 'الخريجين فقط' },
  { value: 'teacher', label: 'المعلمين فقط' },
  { value: 'instructors', label: 'مدربي الأكاديمية فقط' },
]

interface TargetAudienceFieldsProps {
  audience: TargetAudience
  stage: EducationStage | ''
  grade: string
  onChange: (next: { audience: TargetAudience; stage: EducationStage | ''; grade: string }) => void
}

export function TargetAudienceFields({ audience, stage, grade, onChange }: TargetAudienceFieldsProps) {
  const isSchool = audience === 'school_student'
  const isUniv = audience === 'university_student'
  const maxGrade = isSchool && stage ? gradesPerStage[stage] : isUniv ? 7 : 0

  return (
    <div className="grid gap-3 rounded-xl border border-navy-100 bg-white p-3 sm:grid-cols-3">
      <Select
        label="يظهر لـ"
        value={audience}
        onChange={(e) =>
          onChange({ audience: e.target.value as TargetAudience, stage: '', grade: '' })
        }
        options={audienceOptions}
      />

      {isSchool && (
        <Select
          label="المرحلة الدراسية"
          placeholder="كل المراحل"
          value={stage}
          onChange={(e) =>
            onChange({ audience, stage: e.target.value as EducationStage | '', grade: '' })
          }
          options={Object.entries(educationStageLabels).map(([value, label]) => ({ value, label }))}
        />
      )}

      {((isSchool && stage) || isUniv) && maxGrade > 0 && (
        <Select
          label={isSchool ? 'الصف الدراسي' : 'الفرقة'}
          placeholder="كل الصفوف"
          value={grade}
          onChange={(e) => onChange({ audience, stage, grade: e.target.value })}
          options={Array.from({ length: maxGrade }, (_, i) => {
            const g = i + 1
            return { value: String(g), label: gradeLabel(g, isSchool ? (stage as EducationStage) : null) }
          })}
        />
      )}
    </div>
  )
}
