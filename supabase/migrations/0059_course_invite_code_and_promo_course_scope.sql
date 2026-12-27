alter table public.courses
  add column if not exists require_invite_code boolean not null default false;

alter table public.promo_codes
  add column if not exists target_course_id uuid references public.courses(id) on delete set null;

create index if not exists idx_promo_codes_target_course_id
  on public.promo_codes (target_course_id)
  where target_course_id is not null;

-- Enable invite-code requirement on the primary special event course
update public.courses
set require_invite_code = true
where id = '98e31344-753e-46bc-a902-b1b31d0aad31';
