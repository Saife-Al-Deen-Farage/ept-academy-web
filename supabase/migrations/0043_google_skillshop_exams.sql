-- 0043_google_skillshop_exams.sql
-- Seed official Google Skillshop international certifications at 199 EGP with full intermediary details

insert into public.exams (
  title_ar,
  description_ar,
  exam_kind,
  external_provider,
  external_url,
  certificate_title_ar,
  certificate_fee_egp,
  certificate_rights_ar,
  passing_score,
  points_reward,
  duration_minutes,
  is_published
)
select
  e.title_ar,
  e.description_ar,
  'international_prep',
  'Google',
  e.external_url,
  e.certificate_title_ar,
  199,
  'تأهيل واعتماد شهادة Google Skillshop الرسمية عبر أكاديمية EPT بعد رفع إثبات الإتمام.',
  80,
  50,
  0,
  true
from (
  values
    (
      'شهادة تحليلات جوجل المعتمدة (Google Analytics Certification)',
      'ماذا ستستفيد من هذا المسار؟
• إتقان Google Analytics (GA4): جمع البيانات، تحليل سلوك الزوار، وبناء تقارير الأداء والتسويق الرقمي.
• الحصول على شهادة Google Analytics الرسمية من Skillshop وإضافتها لسيرتك الذاتية.

دور أكاديمية EPT كمنصة وسيطة ومؤهلة:
تعمل أكاديمية EPT كمنصة وسيطة لتسهيل الوصول للشهادات الدولية بسعر مدعوم وميسّر (199 ج.م فقط — أو مجاناً كشهادة ثالثة ضمن عرض 2+1) ضمن مبادرات دعم المتعلمين في الدول النامية، وتشمل الرسوم: التوجيه الكامل لخطوات التسجيل والاختبار + مراجعة وتوثيق الشهادة + إصدار شهادة اعتماد موثقة من الأكاديمية برمز QR و ID قابلة للمشاركة على LinkedIn.',
      'https://skillshop.withgoogle.com/',
      'شهادة اعتماد: Google Analytics Certification'
    ),
    (
      'شهادة إعلانات جوجل للبحث (Google Ads Search Certification)',
      'ماذا ستستفيد من هذا المسار؟
• احتراف إنشاء وإدارة وتحسين حملات إعلانات البحث على Google Ads وزيادة العائد على الإعلانات.
• الحصول على شهادة Google Ads Search الرسمية من Skillshop.

دور أكاديمية EPT كمنصة وسيطة ومؤهلة:
تعمل أكاديمية EPT كمنصة وسيطة لتسهيل الوصول للشهادات الدولية بسعر مدعوم وميسّر (199 ج.م فقط — أو مجاناً كشهادة ثالثة ضمن عرض 2+1) ضمن مبادرات دعم المتعلمين في الدول النامية، وتشمل الرسوم: التوجيه الكامل لخطوات التسجيل والاختبار + مراجعة وتوثيق الشهادة + إصدار شهادة اعتماد موثقة من الأكاديمية برمز QR و ID قابلة للمشاركة على LinkedIn.',
      'https://skillshop.withgoogle.com/',
      'شهادة اعتماد: Google Ads Search Certification'
    ),
    (
      'أساسيات التسويق الرقمي من جوجل (Google Digital Marketing)',
      'ماذا ستستفيد من هذا المسار؟
• تعلم أساسيات التسويق الرقمي، تحسين محركات البحث (SEO)، التسويق عبر السوشيال ميديا والمحتوى، وبناء استراتيجية تسويق إلكتروني متكاملة.
• الحصول على شهادة معتمدة من Google Skillshop.

دور أكاديمية EPT كمنصة وسيطة ومؤهلة:
تعمل أكاديمية EPT كمنصة وسيطة لتسهيل الوصول للشهادات الدولية بسعر مدعوم وميسّر (199 ج.م فقط — أو مجاناً كشهادة ثالثة ضمن عرض 2+1) ضمن مبادرات دعم المتعلمين في الدول النامية، وتشمل الرسوم: التوجيه الكامل لخطوات التسجيل والاختبار + مراجعة وتوثيق الشهادة + إصدار شهادة اعتماد موثقة من الأكاديمية برمز QR و ID قابلة للمشاركة على LinkedIn.',
      'https://skillshop.withgoogle.com/',
      'شهادة اعتماد: Google Digital Marketing'
    )
) as e(title_ar, description_ar, external_url, certificate_title_ar)
where not exists (
  select 1 from public.exams existing where existing.title_ar = e.title_ar
);

notify pgrst, 'reload schema';
