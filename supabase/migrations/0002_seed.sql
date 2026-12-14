-- EPT Academy Phase 1 Seed Data
-- 0002_seed.sql

-- 1. Departments
insert into public.departments (slug, name_ar, name_en, sort_order)
values
  ('english', 'EPT الإنجليزية', 'EPT English', 1),
  ('technology', 'EPT التكنولوجيا', 'EPT Technology', 2)
on conflict (slug) do nothing;

-- 2. Placeholder courses (3 per department, price = 0, TODO: confirm price)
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
    ('english', 'تأسيس اللغة الإنجليزية (نموذج تجريبي)', 'English Foundation', 'دورة تجريبية لتأسيس القراءة والكتابة والمحادثة. TODO: confirm price', '8 أسابيع', 1),
    ('english', 'المحادثة العملية (نموذج تجريبي)', 'Practical Conversation', 'دورة تجريبية لتطوير مهارات التحدث والاستماع اليومي. TODO: confirm price', '6 أسابيع', 2),
    ('english', 'إنجليزية للمبتدئين الصغار (نموذج تجريبي)', 'Kids English', 'دورة تجريبية تفاعلية للأطفال لتعلم الأساسيات. TODO: confirm price', '8 أسابيع', 3),
    ('technology', 'أساسيات الحاسب و ICDL (نموذج تجريبي)', 'Computer Basics & ICDL', 'دورة تجريبية في أساسيات الكمبيوتر وبرامج الأوفيس. TODO: confirm price', '6 أسابيع', 1),
    ('technology', 'البرمجة للأطفال Scratch و Python (نموذج تجريبي)', 'Kids Coding (Scratch & Python)', 'دورة تجريبية لتعليم البرمجة والتفكير المنطقي للأطفال. TODO: confirm price', '8 أسابيع', 2),
    ('technology', 'تصميم الويب والذكاء الاصطناعي (نموذج تجريبي)', 'Web Design & AI', 'دورة تجريبية لبناء صفحات الويب واستخدام أدوات الذكاء الاصطناعي. TODO: confirm price', '8 أسابيع', 3)
) as c(dept_slug, title_ar, title_en, description_ar, duration_text, sort_order)
  on d.slug = c.dept_slug;

-- 3. Settings (empty values for the owner to fill)
insert into public.settings (key, value)
values (
  'bank_transfer',
  '{
    "academy_name": "",
    "academy_phone": "",
    "bank_name": "",
    "account_name": "",
    "account_number": "",
    "iban": "",
    "instapay": "",
    "vodafone_cash": ""
  }'::jsonb
)
on conflict (key) do nothing;
