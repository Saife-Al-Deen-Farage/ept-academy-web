-- Add admin-controlled certificate content, template design, and approval on live_rooms

alter table public.live_rooms
  add column if not exists certificate_title_ar text not null default '',
  add column if not exists certificate_rights_ar text not null default 'شهادة حضور ومشاركة صادرة من أكاديمية EPT',
  add column if not exists certificate_template_id uuid references public.certificate_templates(id) on delete set null,
  add column if not exists certificate_approved boolean not null default false;

notify pgrst, 'reload schema';
