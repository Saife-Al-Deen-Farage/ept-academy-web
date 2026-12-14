-- EPT Academy Phase 2 Seed Data
-- 0004_phase2_seed.sql
--
-- Safe to re-run: every insert is guarded with "on conflict do nothing" or "where not exists".
-- All texts are starting values. The owner edits everything from the admin dashboard.

-- 1. Site settings (contact, WhatsApp support, social links)
insert into public.settings (key, value)
values (
  'site',
  '{
    "academy_name": "أكاديمية EPT",
    "tagline": "نُعلّم مهارات اليوم",
    "tagline_en": "Learn Today .. Build Tomorrow",
    "phone": "+201552345749",
    "whatsapp_support": "201552345749",
    "email": "safealdeenfarage@gmail.com",
    "address": "سوهاج – جهينة، بجوار شركة المياه – أعلى عيادة د. محمد حسن حنكوش",
    "social_links": [
      { "platform": "facebook", "url": "" },
      { "platform": "tiktok", "url": "" },
      { "platform": "linkedin", "url": "" }
    ]
  }'::jsonb
)
on conflict (key) do nothing;

-- 2. The comprehensive scholarship (placeholder plan: the owner edits hours, subjects, skills, texts)
insert into public.scholarship_programs (
  slug, title_ar, tagline_ar, description_ar, summary_ar,
  age_min, age_max, total_hours, total_price_egp, installment_options,
  requirements, benefits, offers_ar, is_published, is_featured, sort_order
)
values (
  'comprehensive',
  'المنحة الشاملة',
  'برنامج متكامل من سن 10 إلى 23 سنة: إنجليزي + تكنولوجيا + مهارات المستقبل',
  'برنامج طويل المدى يجمع بين اللغة الإنجليزية ومهارات التكنولوجيا والبرمجة والتصميم والذكاء الاصطناعي، مع متابعة مستمرة وشهادات من الأكاديمية. (نص مبدئي — عدّله من لوحة الأدمن)',
  'هتتعلم إنجليزي وكمبيوتر وبرمجة وتصميم وذكاء اصطناعي في برنامج واحد، بمصاريف 7000 ج.م تتقسط على 3 أو 4 أقساط، وتاخد عضوية ذهبية في الأكاديمية. (نص مبدئي)',
  10, 23, 0, 7000, '{3,4}',
  array[
    'صورة شهادة الميلاد',
    'صورة شخصية حديثة',
    'رقم هاتف ولي الأمر',
    'صورة بطاقة ولي الأمر (للطلاب أقل من 16 سنة)'
  ],
  array[
    'عضوية ذهبية داخل الأكاديمية',
    'شهادة إتمام لكل مرحلة',
    'متابعة دورية مع ولي الأمر',
    'أولوية في المسابقات والعروض'
  ],
  '',
  true,
  true,
  1
)
on conflict (slug) do nothing;

-- 3. Placeholder subjects and skills (only if the program has no items yet)
insert into public.scholarship_items (program_id, kind, name_ar, description_ar, sort_order)
select sp.id, i.kind, i.name_ar, i.description_ar, i.sort_order
from public.scholarship_programs sp
cross join (
  values
    ('subject', 'اللغة الإنجليزية', 'قراءة وكتابة ومحادثة', 1),
    ('subject', 'أساسيات الحاسب و ICDL', 'التعامل مع الكمبيوتر وبرامج الأوفيس', 2),
    ('subject', 'البرمجة: Scratch ثم Python', 'من التفكير المنطقي إلى كتابة الكود', 3),
    ('subject', 'تصميم الويب HTML / CSS / JS', 'بناء صفحات ومواقع حقيقية', 4),
    ('skill', 'التصميم بـ Canva والذكاء الاصطناعي', '', 1),
    ('skill', 'Arduino والروبوتات', '', 2),
    ('skill', 'العرض والتقديم أمام الجمهور', '', 3),
    ('skill', 'حل المشكلات والتفكير النقدي', '', 4)
) as i(kind, name_ar, description_ar, sort_order)
where sp.slug = 'comprehensive'
  and not exists (
    select 1 from public.scholarship_items si where si.program_id = sp.id
  );
