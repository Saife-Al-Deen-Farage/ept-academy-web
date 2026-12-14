-- 0006_courses_catalog.sql
-- Replace placeholder descriptions/titles with clear, production-ready Arabic course copy
-- and add the QUREO Baccalaureate 1st & 2nd secondary tracks + Robotics + Design.
-- Prices remain 0 for the owner to confirm in /admin/courses.

-- Update the 6 seeded placeholder courses by title match (safe if already edited)
update public.courses
set
  title_ar = 'تأسيس اللغة الإنجليزية للمبتدئين',
  title_en = 'English Foundation',
  description_ar = 'برنامج تأسيس شامل في القراءة والكتابة والقواعد وبناء الحصيلة اللغوية بطريقة عملية تناسب المبتدئين. (راجع السعر من لوحة الدورات)',
  duration_text = '8 أسابيع',
  sort_order = 1
where title_ar = 'تأسيس اللغة الإنجليزية (نموذج تجريبي)';

update public.courses
set
  title_ar = 'المحادثة العملية والطلاقة',
  title_en = 'Practical Conversation',
  description_ar = 'تدريب عملي مكثف على الاستماع والنطق السليم والتحدث باللغة الإنجليزية في المواقف اليومية والدراسية. (راجع السعر من لوحة الدورات)',
  duration_text = '6 أسابيع',
  sort_order = 2
where title_ar = 'المحادثة العملية (نموذج تجريبي)';

update public.courses
set
  title_ar = 'تأسيس الإنجليزية والصوتيات للأطفال',
  title_en = 'Phonics & Kids English',
  description_ar = 'تعلّم مخارج الحروف والصوتيات (Phonics) والقراءة الصحيحة وتكوين الجمل بأسلوب تفاعلي محبب للأطفال. (راجع السعر من لوحة الدورات)',
  duration_text = '8 أسابيع',
  sort_order = 3
where title_ar = 'إنجليزية للمبتدئين الصغار (نموذج تجريبي)';

update public.courses
set
  title_ar = 'أساسيات الحاسب و ICDL للناشئين',
  title_en = 'Computer Basics & ICDL',
  description_ar = 'إتقان التعامل مع نظام التشغيل والإنترنت وبرامج الأوفيس (Word, Excel, PowerPoint) بأسلوب عملي في المعمل. (راجع السعر من لوحة الدورات)',
  duration_text = '6 أسابيع',
  sort_order = 1
where title_ar = 'أساسيات الحاسب و ICDL (نموذج تجريبي)';

update public.courses
set
  title_ar = 'البرمجة للأطفال والناشئين (Scratch و Python)',
  title_en = 'Kids Coding (Scratch & Python)',
  description_ar = 'بناء التفكير المنطقي وتصميم الألعاب والتطبيقات التفاعلية عبر Scratch ثم الانتقال السلس إلى لغة Python. (راجع السعر من لوحة الدورات)',
  duration_text = '8 أسابيع',
  sort_order = 2
where title_ar = 'البرمجة للأطفال Scratch و Python (نموذج تجريبي)';

update public.courses
set
  title_ar = 'تصميم الويب والذكاء الاصطناعي',
  title_en = 'Web Design & AI',
  description_ar = 'تعلم بناء صفحات الويب الحديثة (HTML, CSS, JavaScript) وتوظيف أدوات الذكاء الاصطناعي في الإنتاج والتعلم. (راجع السعر من لوحة الدورات)',
  duration_text = '8 أسابيع',
  sort_order = 3
where title_ar = 'تصميم الويب والذكاء الاصطناعي (نموذج تجريبي)';

-- Add missing EPT Technology courses (including QUREO Baccalaureate 1st & 2nd secondary)
insert into public.courses (department_id, title_ar, title_en, description_ar, price_egp, duration_text, is_published, sort_order)
select
  d.id,
  c.title_ar,
  c.title_en,
  c.description_ar,
  0,
  c.duration_text,
  true,
  c.sort_order
from public.departments d
join (
  values
    (
      'technology',
      'منهج البرمجة منصة كيريو (QUREO) — الأول الثانوي (بكالوريا)',
      'QUREO Programming — 1st Secondary Baccalaureate',
      'متابعة وتدريب عملي على أجهزة معمل الأكاديمية بإشراف هندسي لطلاب الصف الأول الثانوي (نظام البكالوريا / منازل / خدمات) لإتقان دروس وتطبيقات منصة QUREO.',
      'فصل دراسي',
      4
    ),
    (
      'technology',
      'منهج البرمجة منصة كيريو (QUREO) — الثاني الثانوي (بكالوريا)',
      'QUREO Programming — 2nd Secondary Baccalaureate',
      'متابعة وتدريب عملي على أجهزة معمل الأكاديمية بإشراف هندسي لطلاب الصف الثاني الثانوي (نظام البكالوريا / منازل / خدمات) وحل المشروعات والاختبارات على منصة QUREO.',
      'فصل دراسي',
      5
    ),
    (
      'technology',
      'أردوينو والروبوتات (Arduino & Robotics)',
      'Arduino & Robotics Lab',
      'مدخل عملي إلى الإلكترونيات والبرمجة المتحكمة وبناء مشروعات الروبوتات الحقيقية خطوة بخطوة داخل معمل الأكاديمية.',
      '8 أسابيع',
      6
    ),
    (
      'technology',
      'التصميم الإبداعي: Photoshop و Canva + الذكاء الاصطناعي',
      'Photoshop, Canva & AI Design',
      'تصميم الإعلانات والهويات البصرية والسوشيال ميديا باحترافية باستخدام Photoshop و Canva مع أدوات الذكاء الاصطناعي.',
      '6 أسابيع',
      7
    )
) as c(dept_slug, title_ar, title_en, description_ar, duration_text, sort_order)
  on d.slug = c.dept_slug
where not exists (
  select 1 from public.courses existing where existing.title_ar = c.title_ar
);
