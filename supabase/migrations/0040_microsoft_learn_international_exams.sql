-- 0040_microsoft_learn_international_exams.sql
-- Seed official free Microsoft Learn Education certifications under international_prep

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
  'Microsoft Learn',
  e.external_url,
  e.certificate_title_ar,
  0,
  'تأهيل واعتماد شهادة Microsoft Learn الرسمية عبر أكاديمية EPT بعد رفع إثبات الإتمام.',
  80,
  50,
  0,
  true
from (
  values
    (
      'مسار الذكاء الاصطناعي للمعلمين والمدربين (AI for Educators)',
      'مسار رسمي مجاني من Microsoft Learn يغطي الذكاء الاصطناعي التوليدي، كتابة الأوامر، واستخدام Copilot في التعليم — مع شهادة وشارة فورية من مايكروسوفت.',
      'https://learn.microsoft.com/en-us/training/paths/ai-education/',
      'شهادة اعتماد: AI for Educators (Microsoft Learn)'
    ),
    (
      'التدريس والأدوات التعليمية بالذكاء الاصطناعي (AI-Powered Teaching)',
      'مسار مجاني من Microsoft Learn لتوظيف أدوات الذكاء الاصطناعي المجانية من مايكروسوفت في التعليم والتقييم وبناء المهارات الرقمية.',
      'https://learn.microsoft.com/en-us/training/paths/ai-powered-teaching-microsoft-education/',
      'شهادة اعتماد: AI-Powered Teaching (Microsoft Learn)'
    ),
    (
      'أكاديمية مايكروسوفت للمعلمين والمدربين (Microsoft Educator Academy)',
      'المسار التأسيسي الرسمي من مايكروسوفت لإتقان Teams و OneNote و PowerPoint وأدوات التعليم الحديثة (خطوة أساسية نحو MIE Expert).',
      'https://learn.microsoft.com/en-us/training/paths/microsoft-educator-academy/',
      'شهادة اعتماد: Microsoft Educator Academy'
    ),
    (
      'مركز شهادات مايكروسوفت للتعليم (Microsoft Educator Center)',
      'البوابة الرسمية المباشرة لإنشاء حساب Microsoft Learn والوصول إلى جميع الاختبارات والشارات المجانية المعتمدة من مايكروسوفت.',
      'https://learn.microsoft.com/en-us/training/educator-center/',
      'شهادة اعتماد: Microsoft Learn Educator Center'
    )
) as e(title_ar, description_ar, external_url, certificate_title_ar)
where not exists (
  select 1 from public.exams existing where existing.external_url = e.external_url
);

notify pgrst, 'reload schema';
