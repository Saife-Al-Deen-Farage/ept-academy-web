export interface FieldPlacement {
  x: number // percentage 0..100 from left
  y: number // percentage 0..100 from top
  size: number // px
  color: string
  visible: boolean
}

export interface TrainingHoursPlacement extends FieldPlacement {
  templateText: string // e.g. 'تم استكمال {hours} ساعة تدريبية'
}

export interface QrPlacement {
  x: number // percentage 0..100 from left
  y: number // percentage 0..100 from top
  size: number // px
  visible: boolean
}

export interface FreeBadgePlacement {
  x: number // percentage 0..100 from left
  y: number // percentage 0..100 from top
  size: number // px
  color: string
  text: string
  visible: boolean
}

export interface CertificateLayoutConfig {
  holderName: FieldPlacement
  titleAr: FieldPlacement
  trainingHours: TrainingHoursPlacement
  issuedAt: FieldPlacement
  certCode: FieldPlacement
  qr: QrPlacement
  freeBadge: FreeBadgePlacement
}

export const DEFAULT_CERT_LAYOUT: CertificateLayoutConfig = {
  holderName: { x: 50, y: 42, size: 28, color: '#FFFFFF', visible: true },
  titleAr: { x: 50, y: 58, size: 18, color: '#F6BC33', visible: true },
  trainingHours: {
    x: 50,
    y: 66,
    size: 14,
    color: '#E2E8F0',
    visible: true,
    templateText: 'تم استكمال {hours} ساعة تدريبية',
  },
  issuedAt: { x: 64, y: 74, size: 13, color: '#E2E8F0', visible: true },
  certCode: { x: 34, y: 74, size: 13, color: '#E2E8F0', visible: true },
  qr: { x: 14, y: 74, size: 88, visible: true },
  freeBadge: { x: 86, y: 14, size: 16, color: '#F6BC33', text: 'FREE', visible: false },
}

export function parseCertLayout(raw: unknown): CertificateLayoutConfig {
  const src = (raw && typeof raw === 'object' ? raw : {}) as Partial<CertificateLayoutConfig>
  return {
    holderName: { ...DEFAULT_CERT_LAYOUT.holderName, ...(src.holderName ?? {}) },
    titleAr: { ...DEFAULT_CERT_LAYOUT.titleAr, ...(src.titleAr ?? {}) },
    trainingHours: { ...DEFAULT_CERT_LAYOUT.trainingHours, ...(src.trainingHours ?? {}) },
    issuedAt: { ...DEFAULT_CERT_LAYOUT.issuedAt, ...(src.issuedAt ?? {}) },
    certCode: { ...DEFAULT_CERT_LAYOUT.certCode, ...(src.certCode ?? {}) },
    qr: { ...DEFAULT_CERT_LAYOUT.qr, ...(src.qr ?? {}) },
    freeBadge: { ...DEFAULT_CERT_LAYOUT.freeBadge, ...(src.freeBadge ?? {}) },
  }
}

export function formatTrainingHoursText(
  hours: number | null | undefined,
  templateText?: string
): string | null {
  if (!hours || hours <= 0) return null
  const tpl = (templateText ?? DEFAULT_CERT_LAYOUT.trainingHours.templateText).trim()
  if (!tpl) return `تم استكمال ${hours} ساعة تدريبية`
  return tpl.includes('{hours}') ? tpl.replace(/\{hours\}/g, String(hours)) : `${tpl} (${hours})`
}
