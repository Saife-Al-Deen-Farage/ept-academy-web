-- 0036_chatgpt_single_product_tiers.sql
-- Store multiple package tiers inside a single product (e.g. ChatGPT Plus)

alter table public.products
  add column if not exists tiers jsonb not null default '[]'::jsonb;

-- Remove the 4 separate ChatGPT rows from 0035 and replace with ONE product holding the 4 tiers
delete from public.products
where title_ar in (
  'حساب ChatGPT Plus (مشترك — أنت + 3 أشخاص)',
  'حساب ChatGPT Plus (مشترك — أنت + 6 أشخاص)',
  'حساب ChatGPT Plus (مشترك — أنت + 8 أشخاص)',
  'حساب ChatGPT Plus (حساب خاص بك وحدك)'
);

insert into public.products (
  title_ar,
  description_ar,
  price_egp,
  delivery_note_ar,
  is_published,
  is_featured,
  approval_status,
  sort_order,
  tiers
)
select
  'حساب ChatGPT Plus',
  'اختر الباقة المناسبة لك عند الشراء: حساب مشترك (مع 3 أو 6 أو 8 أشخاص) أو حساب خاص بك وحدك.',
  150,
  'سيتم إرسال بيانات الحساب (الإيميل وكلمة المرور) لك في الشات داخل الموقع فور اعتماد الإيصال.',
  true,
  true,
  'approved',
  20,
  '[
    {"label": "باقة مشتركة (أنت + 8 أشخاص)", "price_egp": 150},
    {"label": "باقة مشتركة (أنت + 6 أشخاص)", "price_egp": 200},
    {"label": "باقة مشتركة (أنت + 3 أشخاص)", "price_egp": 249},
    {"label": "حساب خاص بك وحدك", "price_egp": 1150}
  ]'::jsonb
where not exists (
  select 1 from public.products where title_ar = 'حساب ChatGPT Plus'
);

notify pgrst, 'reload schema';
