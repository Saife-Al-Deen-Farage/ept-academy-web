alter table public.profiles
  add column if not exists signup_promo_code_id uuid references public.promo_codes(id) on delete set null,
  add column if not exists signup_promo_code text;

create index if not exists idx_profiles_signup_promo_code_id
  on public.profiles (signup_promo_code_id)
  where signup_promo_code_id is not null;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_occupation text := v_meta ->> 'occupation';
  v_stage text := v_meta ->> 'education_stage';
  v_grade smallint := null;
  v_birth date := null;
  v_ref_code text := upper(trim(coalesce(v_meta ->> 'referral_code', '')));
  v_referrer_id uuid := null;
  v_promo_id uuid := null;
  v_promo_code text := null;
  v_full_name text := coalesce(nullif(v_meta ->> 'full_name', ''), nullif(v_meta ->> 'name', ''), '');
  v_avatar text := coalesce(nullif(v_meta ->> 'avatar_url', ''), nullif(v_meta ->> 'picture', ''), null);
begin
  if v_occupation is null
     or v_occupation not in ('school_student', 'university_student', 'teacher', 'graduate', 'other') then
    v_occupation := 'other';
  end if;

  if v_stage is null or v_stage not in ('primary', 'preparatory', 'secondary') then
    v_stage := null;
  end if;

  if coalesce(v_meta ->> 'grade_level', '') ~ '^[1-7]$' then
    v_grade := (v_meta ->> 'grade_level')::smallint;
  end if;

  begin
    if coalesce(v_meta ->> 'birth_date', '') ~ '^\d{4}-\d{2}-\d{2}$' then
      v_birth := (v_meta ->> 'birth_date')::date;
    end if;
  exception when others then
    v_birth := null;
  end;

  if v_ref_code <> '' then
    select id into v_referrer_id
    from public.profiles
    where referral_code = v_ref_code
    limit 1;

    select id, code into v_promo_id, v_promo_code
    from public.promo_codes
    where upper(code) = v_ref_code
    limit 1;
  end if;

  insert into public.profiles (
    id, full_name, phone, role, avatar_path,
    occupation, institution_name, education_stage, grade_level, birth_date, terms_accepted_at,
    referred_by, signup_promo_code_id, signup_promo_code
  )
  values (
    new.id,
    left(v_full_name, 120),
    left(coalesce(v_meta ->> 'phone', ''), 30),
    'student',
    v_avatar,
    v_occupation,
    left(coalesce(v_meta ->> 'institution_name', ''), 160),
    v_stage,
    v_grade,
    v_birth,
    case when v_meta ->> 'terms_accepted' = 'true' then now() else null end,
    v_referrer_id,
    v_promo_id,
    v_promo_code
  );

  if v_referrer_id is not null and v_referrer_id <> new.id then
    perform public.award_points(v_referrer_id, 50, 'دعوة طالب جديد', 'ref:' || new.id::text);
    perform public.award_points(new.id, 25, 'مكافأة التسجيل عبر دعوة', 'ref_welcome:' || new.id::text);
  end if;

  return new;
end;
$$;
