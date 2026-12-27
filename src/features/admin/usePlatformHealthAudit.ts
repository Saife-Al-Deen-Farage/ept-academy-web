import { supabase } from '@/lib/supabase'

export type HealthFindingSeverity = 'critical' | 'warning' | 'info'

export interface HealthFinding {
  severity: HealthFindingSeverity
  title: string
  detail: string
  to: string
  linkLabel: string
}

export interface PlatformHealthReport {
  checkedAt: string
  criticalCount: number
  warningCount: number
  infoCount: number
  findings: HealthFinding[]
}

const SEVERITY_ORDER: Record<HealthFindingSeverity, number> = {
  critical: 0,
  warning: 1,
  info: 2,
}

export async function runAdminPlatformHealthAudit(): Promise<PlatformHealthReport> {
  const [
    coursesRes,
    examsRes,
    questionsRes,
    promosRes,
    paymentsRes,
    enrollmentsRes,
    escalationsRes,
    followupsRes,
    bankRes,
  ] = await Promise.all([
    supabase
      .from('courses')
      .select('id, title_ar, price_egp, cover_path, description_ar, training_hours, is_published, require_invite_code'),
    supabase
      .from('exams')
      .select('id, title_ar, course_id, exam_kind, certificate_fee_egp, access_mode, is_published'),
    supabase.from('exam_questions').select('id, exam_id, question_ar'),
    supabase
      .from('promo_codes')
      .select('id, code, discount_type, discount_value, target_course_id, is_active'),
    supabase
      .from('payments')
      .select('id, student_id, purpose, course_id, scholarship_enrollment_id, certificate_id, amount_egp, status, submitted_at')
      .eq('status', 'pending'),
    supabase
      .from('enrollments')
      .select('id, student_id, course_id, status, requested_at')
      .eq('status', 'pending'),
    supabase
      .from('ai_chat_logs')
      .select('id, escalated, escalation_resolved')
      .eq('escalated', true)
      .eq('escalation_resolved', false),
    supabase
      .from('ai_followups')
      .select('id, scheduled_for, status')
      .eq('status', 'scheduled'),
    supabase.from('settings').select('key, value').eq('key', 'bank_transfer').maybeSingle(),
  ])

  const courses = coursesRes.data ?? []
  const exams = examsRes.data ?? []
  const questions = questionsRes.data ?? []
  const promos = promosRes.data ?? []
  const pendingPayments = paymentsRes.data ?? []
  const pendingEnrollments = enrollmentsRes.data ?? []
  const unresolvedEscalations = escalationsRes.data ?? []
  const scheduledFollowups = followupsRes.data ?? []
  const bankVal = (bankRes.data?.value && typeof bankRes.data.value === 'object'
    ? bankRes.data.value
    : {}) as Record<string, unknown>

  const courseMap = new Map(courses.map((c) => [c.id, c]))
  const findings: HealthFinding[] = []

  // Group questions by exam
  const qByExam = new Map<string, string[]>()
  for (const q of questions) {
    const arr = qByExam.get(q.exam_id) ?? []
    arr.push(String(q.question_ar || '').trim().toLowerCase())
    qByExam.set(q.exam_id, arr)
  }

  // 1 & 2. Published non-external exams with 0 questions or duplicate questions
  for (const ex of exams) {
    const qTexts = qByExam.get(ex.id) ?? []
    if (ex.is_published && ex.exam_kind !== 'international_prep' && qTexts.length === 0) {
      findings.push({
        severity: 'critical',
        title: `امتحان منشور بدون أسئلة: ${ex.title_ar}`,
        detail: 'هذا الامتحان ظاهر للطلاب ولا يحتوي على أي أسئلة MCQ حالياً.',
        to: '/admin/exams',
        linkLabel: 'إضافة أسئلة',
      })
    }
    if (qTexts.length > 0) {
      const seen = new Set<string>()
      let dupeCount = 0
      for (const qt of qTexts) {
        if (!qt) continue
        if (seen.has(qt)) dupeCount += 1
        else seen.add(qt)
      }
      if (dupeCount > 0) {
        findings.push({
          severity: 'critical',
          title: `أسئلة مكررة داخل امتحان: ${ex.title_ar}`,
          detail: `تم رصد ${dupeCount} سؤال مكرر (الإجمالي ${qTexts.length}). افتح بنك الأسئلة واضغط «حذف المكرر».`,
          to: '/admin/exams',
          linkLabel: 'تنظيف التكرار',
        })
      }
    }

    // 5. Double-fee risk on paid course-completed-only academy exams
    // Only warn when certificate fee is large relative to course price (>=35%) or equals a remaining balance after 200 deposit.
    if (ex.is_published && ex.exam_kind === 'academy' && ex.access_mode === 'course_completed_only' && ex.course_id) {
      const linkedCourse = courseMap.get(ex.course_id)
      const cPrice = Number(linkedCourse?.price_egp) || 0
      const certFee = Number(ex.certificate_fee_egp) || 0
      const isLargeFee = cPrice > 0 && certFee >= Math.round(cPrice * 0.35)
      const equalsDepositRemainder = cPrice > 200 && certFee === cPrice - 200
      if (isLargeFee || equalsDepositRemainder) {
        findings.push({
          severity: 'warning',
          title: `احتمال دفع مزدوج (دورة + شهادة): ${ex.title_ar}`,
          detail: `الدورة سعرها ${cPrice} ج.م وعلى الامتحان رسوم شهادة إضافية ${certFee} ج.م. تأكد أن ذلك مقصود حتى لا يُطالب الطالب برسوم مرتين.`,
          to: '/admin/exams',
          linkLabel: 'مراجعة الرسوم',
        })
      }
    }
  }

  // 3. Duplicate pending payments
  const payCounts = new Map<string, number>()
  for (const p of pendingPayments) {
    const target = p.course_id ?? p.scholarship_enrollment_id ?? p.certificate_id ?? ''
    const key = `${p.student_id}:${p.purpose}:${target}:${Number(p.amount_egp) || 0}`
    payCounts.set(key, (payCounts.get(key) ?? 0) + 1)
  }
  const duplicatePayGroups = Array.from(payCounts.values()).filter((n) => n > 1).length
  if (duplicatePayGroups > 0) {
    findings.push({
      severity: 'critical',
      title: `إيصالات دفع معلقة مكررة (${duplicatePayGroups} حالة)`,
      detail: 'توجد إيصالات معلقة متطابقة لنفس الطالب والمبلغ — راجعها لئلا يُعتمد طلب مرتين.',
      to: '/admin/payments',
      linkLabel: 'مراجعة الدفع',
    })
  }

  // 4. Pricing / promo code conflicts on course-scoped fixed promo codes
  for (const promo of promos) {
    if (!promo.is_active || promo.discount_type !== 'fixed' || !promo.target_course_id) continue
    const course = courseMap.get(promo.target_course_id)
    if (!course) continue
    const price = Number(course.price_egp) || 0
    const disc = Number(promo.discount_value) || 0
    if (price > 0 && disc >= price) {
      findings.push({
        severity: 'warning',
        title: `تعارض كود الخصم ${promo.code} مع سعر الدورة`,
        detail: `الخصم الثابت (${disc} ج.م) يساوي أو يتجاوز سعر "${course.title_ar}" (${price} ج.م).`,
        to: '/admin/promo',
        linkLabel: 'مراجعة الأكواد',
      })
    } else if (price > 200 && price - disc <= 200 && price - disc > 0) {
      findings.push({
        severity: 'warning',
        title: `كود ${promo.code} يلغي المتبقي بعد الديبوزيت`,
        detail: `بعد خصم ${disc} ج.م من "${course.title_ar}" (${price} ج.م) يصبح الإجمالي ${price - disc} ج.م (أقل من أو يساوي الديبوزيت 200 ج.م).`,
        to: '/admin/promo',
        linkLabel: 'مراجعة التسعير',
      })
    }
  }

  // 6. Stale pending requests (> 24 hours)
  const staleCutoff = Date.now() - 24 * 3600 * 1000
  const stalePayments = pendingPayments.filter((p) => new Date(p.submitted_at).getTime() < staleCutoff).length
  if (stalePayments > 0) {
    findings.push({
      severity: 'warning',
      title: `${stalePayments} إيصال دفع معلق لأكثر من 24 ساعة`,
      detail: 'يُنصح بمراجعتها سريعاً حتى لا يتأخر تفعيل حسابات الطلاب.',
      to: '/admin/payments',
      linkLabel: 'فتح الإيصالات',
    })
  }
  const staleEnrollments = pendingEnrollments.filter((e) => new Date(e.requested_at).getTime() < staleCutoff).length
  if (staleEnrollments > 0) {
    findings.push({
      severity: 'warning',
      title: `${staleEnrollments} طلب تسجيل دورة معلق لأكثر من 24 ساعة`,
      detail: 'توجد طلبات تسجيل تنتظر القبول أو الرفض منذ أكثر من يوم.',
      to: '/admin/enrollments',
      linkLabel: 'طلبات التسجيل',
    })
  }

  // 7. AI CRM backlog
  if (unresolvedEscalations.length > 0) {
    findings.push({
      severity: 'critical',
      title: `${unresolvedEscalations.length} سؤال مصعّد من المساعد الذكي بانتظار ردك`,
      detail: 'أسئلة لم يتمكن المساعد من حسمها وتم تحويلها للإنبوكس.',
      to: '/admin/inbox#ai-crm',
      linkLabel: 'فتح التصعيدات',
    })
  }
  const dueFollowups = scheduledFollowups.filter((f) => new Date(f.scheduled_for).getTime() <= Date.now()).length
  if (dueFollowups > 0) {
    findings.push({
      severity: 'warning',
      title: `${dueFollowups} رسالة متابعة / فيدباك حان موعد إرسالها`,
      detail: 'اضغط «إرسال المتابعات المستحقة الآن» من قسم المساعد الذكي بالإنبوكس.',
      to: '/admin/inbox#ai-crm',
      linkLabel: 'إرسال المتابعات',
    })
  }

  // 8. Missing bank/wallet info & incomplete published courses
  const vCash = String(bankVal.vodafone_cash ?? '').trim()
  const insta = String(bankVal.instapay ?? '').trim()
  if (!vCash && !insta) {
    findings.push({
      severity: 'warning',
      title: 'بيانات التحويل غير مكتملة (فودافون كاش / إنستاباي)',
      detail: 'أضف رقم فودافون كاش أو رابط إنستاباي في إعدادات الموقع ليتمكن الطلاب من الدفع.',
      to: '/admin/settings',
      linkLabel: 'الإعدادات',
    })
  }

  const incompleteCourses = courses.filter(
    (c) =>
      c.is_published &&
      (!String(c.cover_path ?? '').trim() ||
        !String(c.description_ar ?? '').trim() ||
        !(Number(c.training_hours) > 0)),
  )
  if (incompleteCourses.length > 0) {
    const sample = incompleteCourses
      .slice(0, 3)
      .map((c) => {
        const missing: string[] = []
        if (!String(c.cover_path ?? '').trim()) missing.push('صورة غلاف')
        if (!String(c.description_ar ?? '').trim()) missing.push('وصف')
        if (!(Number(c.training_hours) > 0)) missing.push('ساعات تدريبية')
        return `${c.title_ar} (${missing.join('، ')})`
      })
      .join(' • ')
    findings.push({
      severity: 'info',
      title: `${incompleteCourses.length} دورة منشورة ينقصها بعض التفاصيل`,
      detail: sample,
      to: '/admin/courses',
      linkLabel: 'مراجعة الدورات',
    })
  }

  findings.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity])

  return {
    checkedAt: new Date().toISOString(),
    criticalCount: findings.filter((f) => f.severity === 'critical').length,
    warningCount: findings.filter((f) => f.severity === 'warning').length,
    infoCount: findings.filter((f) => f.severity === 'info').length,
    findings,
  }
}
