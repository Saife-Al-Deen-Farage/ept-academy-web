import type {
  AnnouncementPlacement,
  EducationStage,
  Occupation,
  PaymentMethod,
  RevenueSource,
  ScholarshipEnrollmentStatus,
  UserRole,
} from '@/types/db'

export const occupationLabels: Record<Occupation, string> = {
  school_student: 'طالب مدرسة',
  university_student: 'طالب جامعي',
  teacher: 'مدرس / معلم',
  graduate: 'خريج',
  other: 'أخرى',
}

export const educationStageLabels: Record<EducationStage, string> = {
  primary: 'المرحلة الابتدائية',
  preparatory: 'المرحلة الإعدادية',
  secondary: 'المرحلة الثانوية',
}

/** Number of grades in each Egyptian school stage. */
export const gradesPerStage: Record<EducationStage, number> = {
  primary: 6,
  preparatory: 3,
  secondary: 3,
}

const ordinalAr = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع']

export function gradeLabel(grade: number | null | undefined, stage?: EducationStage | null): string {
  if (!grade) return '—'
  const ordinal = ordinalAr[grade - 1] ?? String(grade)
  if (stage === 'primary') return `الصف ${ordinal} الابتدائي`
  if (stage === 'preparatory') return `الصف ${ordinal} الإعدادي`
  if (stage === 'secondary') return `الصف ${ordinal} الثانوي`
  return `الفرقة ${ordinal}`
}

export function installmentLabel(n: number): string {
  return `القسط ${ordinalAr[n - 1] ?? n}`
}

export const roleLabels: Record<UserRole, string> = {
  student: 'طالب',
  instructor: 'مدرب',
  admin: 'أدمن',
}

export const paymentMethodLabels: Record<PaymentMethod, string> = {
  vodafone_cash: 'فودافون كاش',
  instapay: 'إنستاباي',
  bank_transfer: 'تحويل بنكي',
  cash: 'نقدي في الأكاديمية',
}

export const revenueSourceLabels: Record<RevenueSource, string> = {
  course: 'الكورسات',
  scholarship: 'المنحة الشاملة',
  product: 'المنتجات الرقمية',
  certificate: 'الشهادات',
}

export const scholarshipStatusLabels: Record<ScholarshipEnrollmentStatus, string> = {
  pending: 'قيد المراجعة',
  approved: 'مقبول',
  rejected: 'مرفوض',
  cancelled: 'ملغي',
  completed: 'مكتمل',
}

export const placementLabels: Record<AnnouncementPlacement, string> = {
  top_bar: 'الشريط العلوي',
  offer: 'العروض والخصومات',
  event: 'الأحداث والفعاليات',
}

export const socialPlatformLabels: Record<string, string> = {
  facebook: 'فيسبوك',
  tiktok: 'تيك توك',
  linkedin: 'لينكد إن',
  instagram: 'إنستجرام',
  youtube: 'يوتيوب',
  x: 'X (تويتر)',
  telegram: 'تليجرام',
  website: 'الموقع',
}
