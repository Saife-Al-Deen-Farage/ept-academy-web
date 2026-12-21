-- 0032_upper_vibe_event.sql
-- Seed Upper Vibe event online workshops (360 EGP -> 180 EGP after 50% UPPERVIBE promo),
-- their end-of-workshop exams (70 EGP cert fee -> 250 EGP total with QR/ID/LinkedIn + free Canva Pro),
-- and the UPPERVIBE 50% promo code.

-- 1. Insert the 3 online workshops under EPT Technology
insert into public.courses (
  department_id,
  title_ar,
  title_en,
  description_ar,
  price_egp,
  duration_text,
  track_ar,
  is_published,
  sort_order
)
select
  d.id,
  w.title_ar,
  w.title_en,
  w.description_ar,
  360,
  '3 سيشنز (ساعتان – ساعتان ونصف للسيشن)',
  'ورش أونلاين — إيفنت Upper Vibe',
  true,
  w.sort_order
from public.departments d
join (
  values
    (
      'ورشة التصميم على Canva والجرافيك ديزاين',
      'Canva & Graphic Design Workshop',
      'ورشة عملية أونلاين من 3 سيشنز لتصميم الإعلانات والهويات البصرية باحترافية على Canva. تشمل اشتراك Canva Pro مجاناً عند الاشتراك + امتحان نهائي مع إمكانية استخراج شهادة معتمدة بـ QR Code و ID قابلة للمشاركة مباشرة على LinkedIn ومنصات العمل الحر.',
      10
    ),
    (
      'ورشة استخدام أدوات الذكاء الاصطناعي',
      'AI Tools Mastery Workshop',
      'ورشة عملية أونلاين من 3 سيشنز لإتقان أدوات الذكاء الاصطناعي مثل ChatGPT في الدراسة والعمل الحر وصناعة المحتوى. تشمل اشتراك Canva Pro مجاناً عند الاشتراك + امتحان نهائي مع إمكانية استخراج شهادة معتمدة بـ QR Code و ID قابلة للمشاركة مباشرة على LinkedIn ومنصات العمل الحر.',
      11
    ),
    (
      'ورشة البيزنس والمنتجات الرقمية',
      'Business & Digital Products Workshop',
      'ورشة عملية أونلاين من 3 سيشنز لبناء وتسويق المنتجات الرقمية والعمل الحر أونلاين. تشمل اشتراك Canva Pro مجاناً عند الاشتراك + امتحان نهائي مع إمكانية استخراج شهادة معتمدة بـ QR Code و ID قابلة للمشاركة مباشرة على LinkedIn ومنصات العمل الحر.',
      12
    )
) as w(title_ar, title_en, description_ar, sort_order)
  on d.slug = 'technology'
where not exists (
  select 1 from public.courses existing where existing.title_ar = w.title_ar
);

-- 2. Insert the 3 end-of-workshop exams (70 EGP cert fee => 180 + 70 = 250 EGP total)
insert into public.exams (
  title_ar,
  description_ar,
  course_id,
  exam_kind,
  certificate_title_ar,
  certificate_fee_egp,
  certificate_rights_ar,
  passing_score,
  points_reward,
  duration_minutes,
  is_published
)
select
  e.exam_title,
  e.exam_desc,
  c.id,
  'academy',
  e.cert_title,
  70,
  'شهادة معتمدة من قسم التكنولوجيا بأكاديمية EPT برمز تحقق QR و ID فوري قابلة للإضافة مباشرة على LinkedIn ومنصات العمل الحر.',
  70,
  50,
  20,
  true
from (
  values
    (
      'ورشة التصميم على Canva والجرافيك ديزاين',
      'الامتحان النهائي — ورشة التصميم على Canva والجرافيك ديزاين',
      'اختبار تقييمي لنهاية الورشة للحصول على الشهادة المعتمدة برمز QR و ID وإضافتها على LinkedIn.',
      'شهادة إتمام ورشة التصميم على Canva والجرافيك ديزاين'
    ),
    (
      'ورشة استخدام أدوات الذكاء الاصطناعي',
      'الامتحان النهائي — ورشة استخدام أدوات الذكاء الاصطناعي',
      'اختبار تقييمي لنهاية الورشة للحصول على الشهادة المعتمدة برمز QR و ID وإضافتها على LinkedIn.',
      'شهادة إتمام ورشة استخدام أدوات الذكاء الاصطناعي'
    ),
    (
      'ورشة البيزنس والمنتجات الرقمية',
      'الامتحان النهائي — ورشة البيزنس والمنتجات الرقمية',
      'اختبار تقييمي لنهاية الورشة للحصول على الشهادة المعتمدة برمز QR و ID وإضافتها على LinkedIn.',
      'شهادة إتمام ورشة البيزنس والمنتجات الرقمية'
    )
) as e(course_title, exam_title, exam_desc, cert_title)
join public.courses c on c.title_ar = e.course_title
where not exists (
  select 1 from public.exams existing where existing.title_ar = e.exam_title
);

-- 3. Upsert the UPPERVIBE 50% promo code
insert into public.promo_codes (
  code,
  affiliate_name,
  discount_type,
  discount_value,
  applies_to,
  is_active
)
values (
  'UPPERVIBE',
  'Upper Vibe Event',
  'percent',
  50,
  'all',
  true
)
on conflict (code) do update
set
  discount_type = excluded.discount_type,
  discount_value = excluded.discount_value,
  applies_to = excluded.applies_to,
  is_active = true;
