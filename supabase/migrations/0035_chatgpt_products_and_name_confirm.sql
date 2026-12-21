-- 0035_chatgpt_products_and_name_confirm.sql
-- 1. Add name_confirmed flag to profiles so Gmail/OAuth users must manually confirm their real full name
alter table public.profiles
  add column if not exists name_confirmed boolean not null default false;

-- Existing users already registered before this migration are marked confirmed
update public.profiles set name_confirmed = true where name_confirmed = false;

-- 2. Seed the 4 ChatGPT Plus plans in public.products
insert into public.products (
  title_ar,
  description_ar,
  price_egp,
  delivery_note_ar,
  is_published,
  is_featured,
  approval_status,
  sort_order
)
select
  p.title_ar,
  p.description_ar,
  p.price_egp,
  'سيتم إرسال بيانات الحساب (الإيميل وكلمة المرور) لك في الشات داخل الموقع فور اعتماد الإيصال.',
  true,
  p.is_featured,
  'approved',
  p.sort_order
from (
  values
    (
      'حساب ChatGPT Plus (مشترك — أنت + 3 أشخاص)',
      'اشتراك ChatGPT Plus في حساب مشترك يضم 4 أشخاص فقط (أنت + 3 أشخاص) لضمان سرعة واستقرار الاستخدام.',
      249,
      true,
      20
    ),
    (
      'حساب ChatGPT Plus (مشترك — أنت + 6 أشخاص)',
      'اشتراك ChatGPT Plus في حساب مشترك يضم 7 أشخاص (أنت + 6 أشخاص) بسعر اقتصادي.',
      200,
      false,
      21
    ),
    (
      'حساب ChatGPT Plus (مشترك — أنت + 8 أشخاص)',
      'اشتراك ChatGPT Plus في حساب مشترك يضم 9 أشخاص (أنت + 8 أشخاص) بأقل تكلفة.',
      150,
      false,
      22
    ),
    (
      'حساب ChatGPT Plus (حساب خاص بك وحدك)',
      'حساب ChatGPT Plus خاص بك بالكامل وبريدك السري وحدك بدون أي مشاركة مع أشخاص آخرين.',
      1150,
      true,
      23
    )
) as p(title_ar, description_ar, price_egp, is_featured, sort_order)
where not exists (
  select 1 from public.products existing where existing.title_ar = p.title_ar
);

notify pgrst, 'reload schema';
