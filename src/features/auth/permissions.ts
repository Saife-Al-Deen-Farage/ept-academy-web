import type { Profile } from '@/types/db'

export type PermissionSection =
  | 'courses'
  | 'exams'
  | 'certificates'
  | 'rooms'
  | 'products'
  | 'notices'
  | 'inbox'
  | 'schedule'

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete' | 'approve' | 'block' | 'send' | 'reply'

export type UserPermissionsMap = Partial<Record<PermissionSection, Partial<Record<PermissionAction, boolean>>>>

export interface PermissionSectionMeta {
  key: PermissionSection
  label: string
  desc: string
  actions: Array<{ key: PermissionAction; label: string }>
}

export const PERMISSION_SECTIONS: PermissionSectionMeta[] = [
  {
    key: 'courses',
    label: 'الأقسام والدورات',
    desc: 'إدارة الأقسام الرئيسية وإضافة أو تعديل أو حذف الدورات',
    actions: [
      { key: 'view', label: 'عرض' },
      { key: 'create', label: 'إضافة' },
      { key: 'edit', label: 'تعديل' },
      { key: 'delete', label: 'حذف' },
    ],
  },
  {
    key: 'exams',
    label: 'الامتحانات وبنك الأسئلة',
    desc: 'إنشاء الاختبارات واستيراد/توليد الأسئلة وتعديلها',
    actions: [
      { key: 'view', label: 'عرض' },
      { key: 'create', label: 'إضافة' },
      { key: 'edit', label: 'تعديل' },
      { key: 'delete', label: 'حذف' },
    ],
  },
  {
    key: 'certificates',
    label: 'إصدار وحجب الشهادات',
    desc: 'مراجعة واعتماد أو حجب وحذف شهادات الطلاب',
    actions: [
      { key: 'view', label: 'عرض' },
      { key: 'approve', label: 'اعتماد' },
      { key: 'block', label: 'حجب' },
      { key: 'delete', label: 'حذف' },
    ],
  },
  {
    key: 'rooms',
    label: 'غرف المحاضرات',
    desc: 'إنشاء غرف بث مباشر، اعتمادها، أو حذفها',
    actions: [
      { key: 'view', label: 'عرض' },
      { key: 'create', label: 'إنشاء' },
      { key: 'approve', label: 'اعتماد' },
      { key: 'delete', label: 'حذف' },
    ],
  },
  {
    key: 'products',
    label: 'المنتجات والملازم',
    desc: 'إضافة ملازم PDF ومنتجات رقمية أو تعديلها وحذفها',
    actions: [
      { key: 'view', label: 'عرض' },
      { key: 'create', label: 'إضافة' },
      { key: 'edit', label: 'تعديل' },
      { key: 'delete', label: 'حذف' },
    ],
  },
  {
    key: 'notices',
    label: 'إشعارات الطلاب',
    desc: 'إرسال إشعارات أو روابط جروبات للطلبة',
    actions: [
      { key: 'view', label: 'عرض' },
      { key: 'send', label: 'إرسال' },
      { key: 'delete', label: 'حذف' },
    ],
  },
  {
    key: 'inbox',
    label: 'صندوق الرسائل (الإنبوكس)',
    desc: 'قراءة رسائل الطلاب والرد عليها',
    actions: [
      { key: 'view', label: 'عرض' },
      { key: 'reply', label: 'رد ومراسلة' },
    ],
  },
  {
    key: 'schedule',
    label: 'جدول المواعيد',
    desc: 'إضافة وتعديل وحذف مواعيد الحصص',
    actions: [
      { key: 'view', label: 'عرض' },
      { key: 'edit', label: 'تعديل' },
      { key: 'delete', label: 'حذف' },
    ],
  },
]

export const PERMISSION_PRESETS: Array<{ label: string; map: UserPermissionsMap }> = [
  {
    label: 'مشرف كامل (بدون إعدادات)',
    map: {
      courses: { view: true, create: true, edit: true, delete: true },
      exams: { view: true, create: true, edit: true, delete: true },
      certificates: { view: true, approve: true, block: true, delete: false },
      rooms: { view: true, create: true, approve: true, delete: false },
      products: { view: true, create: true, edit: true, delete: false },
      notices: { view: true, send: true, delete: true },
      inbox: { view: true, reply: true },
      schedule: { view: true, edit: true, delete: false },
    },
  },
  {
    label: 'مشرف امتحانات وشهادات',
    map: {
      exams: { view: true, create: true, edit: true, delete: false },
      certificates: { view: true, approve: true, block: true, delete: false },
    },
  },
  {
    label: 'معيد / مدرب متعاون',
    map: {
      rooms: { view: true, create: true },
      products: { view: true, create: true },
      exams: { view: true, create: true, edit: true },
      notices: { view: true, send: true },
    },
  },
  {
    label: 'مسح جميع الصلاحيات',
    map: {},
  },
]

export function checkPermission(
  profile: Profile | null | undefined,
  section: PermissionSection,
  action: PermissionAction,
): boolean {
  if (!profile) return false
  if (profile.role === 'admin') return true
  const raw = profile.permissions
  if (!raw || typeof raw !== 'object') return false
  const sec = (raw as UserPermissionsMap)[section]
  return Boolean(sec && sec[action])
}

export function hasAnyPermission(profile: Profile | null | undefined): boolean {
  if (!profile) return false
  const raw = profile.permissions
  if (!raw || typeof raw !== 'object') return false
  return Object.values(raw as UserPermissionsMap).some(
    (actions) => actions && Object.values(actions).some(Boolean),
  )
}

export function hasSectionAccess(
  profile: Profile | null | undefined,
  section: PermissionSection,
): boolean {
  if (!profile) return false
  if (profile.role === 'admin') return true
  const raw = profile.permissions
  if (!raw || typeof raw !== 'object') return false
  const actions = (raw as UserPermissionsMap)[section]
  return Boolean(actions && Object.values(actions).some(Boolean))
}
