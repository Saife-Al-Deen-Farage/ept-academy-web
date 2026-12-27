-- Track invite / promo code discounts directly on enrollments so students
-- immediately see their net required fee on /student/payments before paying.

alter table public.enrollments
  add column if not exists promo_code_id uuid references public.promo_codes(id) on delete set null,
  add column if not exists promo_code text,
  add column if not exists discount_egp numeric(10,2) not null default 0 check (discount_egp >= 0);

create index if not exists idx_enrollments_promo_code_id
  on public.enrollments (promo_code_id)
  where promo_code_id is not null;

-- Server-side validation prevents clients from spoofing arbitrary discount_egp.
create or replace function public.validate_enrollment_promo_on_insert()
returns trigger
language plpgsql
security definer
set search_path = 'public'
as $$
declare
  v_promo record;
  v_price numeric(10,2);
  v_raw_code text;
begin
  v_raw_code := nullif(upper(trim(coalesce(new.promo_code, ''))), '');

  if new.promo_code_id is null and v_raw_code is null then
    new.promo_code_id := null;
    new.promo_code := null;
    new.discount_egp := 0;
    return new;
  end if;

  if new.promo_code_id is not null then
    select * into v_promo
    from public.promo_codes
    where id = new.promo_code_id
      and is_active = true
      and (expires_at is null or expires_at > now())
      and (max_uses is null or uses_count < max_uses)
      and applies_to in ('all', 'course')
      and (target_course_id is null or target_course_id = new.course_id)
    limit 1;
  else
    select * into v_promo
    from public.promo_codes
    where upper(code) = v_raw_code
      and is_active = true
      and (expires_at is null or expires_at > now())
      and (max_uses is null or uses_count < max_uses)
      and applies_to in ('all', 'course')
      and (target_course_id is null or target_course_id = new.course_id)
    limit 1;
  end if;

  select coalesce(price_egp, 0) into v_price
  from public.courses
  where id = new.course_id;

  if v_promo.id is not null and v_price > 0 then
    new.promo_code_id := v_promo.id;
    new.promo_code := v_promo.code;
    if v_promo.discount_type = 'percent' then
      new.discount_egp := least(v_price, round((v_price * v_promo.discount_value) / 100.0));
    else
      new.discount_egp := least(v_price, v_promo.discount_value);
    end if;
  else
    new.promo_code_id := null;
    new.promo_code := null;
    new.discount_egp := 0;
  end if;

  return new;
end;
$$;

drop trigger if exists enrollments_validate_promo on public.enrollments;
create trigger enrollments_validate_promo
  before insert on public.enrollments
  for each row
  execute function public.validate_enrollment_promo_on_insert();

-- Keep promo metadata synced when a course payment is approved.
create or replace function public.approve_course_enrollment_on_payment()
returns trigger
language plpgsql
security definer
set search_path = 'public'
as $$
declare
  v_existing_id uuid;
  v_promo_code text;
begin
  if new.status = 'approved'
     and coalesce(old.status, 'pending') <> 'approved'
     and new.purpose = 'course'
     and new.course_id is not null
     and new.student_id is not null then

    if new.promo_code_id is not null then
      select code into v_promo_code
      from public.promo_codes
      where id = new.promo_code_id
      limit 1;
    end if;

    select id into v_existing_id
    from public.enrollments
    where student_id = new.student_id
      and course_id = new.course_id
      and status in ('pending', 'approved')
    order by requested_at desc
    limit 1;

    if v_existing_id is not null then
      update public.enrollments
      set status = 'approved',
          decided_by = coalesce(new.decided_by, decided_by),
          decided_at = coalesce(new.decided_at, now()),
          promo_code_id = coalesce(promo_code_id, new.promo_code_id),
          promo_code = coalesce(promo_code, v_promo_code),
          discount_egp = greatest(coalesce(discount_egp, 0), coalesce(new.discount_egp, 0))
      where id = v_existing_id;
    else
      insert into public.enrollments (
        student_id,
        course_id,
        status,
        decided_by,
        decided_at,
        note,
        promo_code_id,
        promo_code,
        discount_egp
      )
      values (
        new.student_id,
        new.course_id,
        'approved',
        new.decided_by,
        coalesce(new.decided_at, now()),
        'تم الاعتماد تلقائياً بعد مراجعة الأدمن لإيصال الدفع',
        new.promo_code_id,
        v_promo_code,
        coalesce(new.discount_egp, 0)
      );
    end if;
  end if;
  return new;
end;
$$;
