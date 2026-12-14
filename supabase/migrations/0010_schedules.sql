-- 0010_schedules.sql
-- Academy weekly schedule, automatic room/instructor conflict prevention,
-- and instructor session postponement/cancellation with automatic student notices.

create table public.course_schedules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  instructor_id uuid references public.profiles(id) on delete set null,
  room_name text not null default 'القاعة الرئيسية',
  day_of_week smallint not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint course_schedules_time_order check (end_time > start_time)
);

create index idx_course_schedules_course on public.course_schedules(course_id);
create index idx_course_schedules_instructor on public.course_schedules(instructor_id);
create index idx_course_schedules_day on public.course_schedules(day_of_week);

-- Prevent overlapping sessions in the same room OR with the same instructor on the same day
create or replace function public.check_schedule_conflict()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_conflict record;
begin
  if not new.is_active then
    return new;
  end if;

  select cs.id, c.title_ar, cs.room_name, cs.start_time, cs.end_time
  into v_conflict
  from public.course_schedules cs
  join public.courses c on c.id = cs.course_id
  where cs.id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid)
    and cs.is_active = true
    and cs.day_of_week = new.day_of_week
    and new.start_time < cs.end_time
    and new.end_time > cs.start_time
    and (
      lower(trim(cs.room_name)) = lower(trim(new.room_name))
      or (new.instructor_id is not null and cs.instructor_id = new.instructor_id)
    )
  limit 1;

  if found then
    raise exception 'تعارض في الموعد مع حصة "%" في % (% - %)',
      v_conflict.title_ar, v_conflict.room_name, v_conflict.start_time, v_conflict.end_time;
  end if;

  return new;
end;
$$;

create trigger trg_course_schedules_conflict
  before insert or update on public.course_schedules
  for each row execute function public.check_schedule_conflict();

-- Session exceptions (postponed / cancelled) managed by instructor (own) or admin
create table public.schedule_exceptions (
  id uuid primary key default gen_random_uuid(),
  schedule_id uuid not null references public.course_schedules(id) on delete cascade,
  session_date date not null,
  status text not null check (status in ('rescheduled', 'cancelled')),
  new_date date,
  new_start_time time,
  reason text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index idx_schedule_exceptions_schedule on public.schedule_exceptions(schedule_id);
create index idx_schedule_exceptions_date on public.schedule_exceptions(session_date);

-- Automatically notify all enrolled students in that course when a session is postponed/cancelled
create or replace function public.notify_on_schedule_exception()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_course_id uuid;
  v_course_title text;
  v_title text;
  v_body text;
begin
  select cs.course_id, c.title_ar
  into v_course_id, v_course_title
  from public.course_schedules cs
  join public.courses c on c.id = cs.course_id
  where cs.id = new.schedule_id;

  if v_course_id is null then
    return new;
  end if;

  if new.status = 'cancelled' then
    v_title := 'إلغاء حصة: ' || v_course_title;
    v_body := 'تم إلغاء حصة يوم ' || new.session_date::text ||
      case when new.reason <> '' then ' — السبب: ' || new.reason else '' end;
  else
    v_title := 'تأجيل حصة: ' || v_course_title;
    v_body := 'تم تأجيل حصة يوم ' || new.session_date::text ||
      case when new.new_date is not null then ' إلى يوم ' || new.new_date::text else '' end ||
      case when new.new_start_time is not null then ' الساعة ' || left(new.new_start_time::text, 5) else '' end ||
      case when new.reason <> '' then ' — ' || new.reason else '' end;
  end if;

  insert into public.student_notices (title_ar, body_ar, target_kind, target_course_id, created_by)
  values (v_title, v_body, 'course', v_course_id, new.created_by);

  return new;
end;
$$;

create trigger trg_notify_schedule_exception
  after insert on public.schedule_exceptions
  for each row execute function public.notify_on_schedule_exception();

alter table public.course_schedules enable row level security;
alter table public.schedule_exceptions enable row level security;

create policy "course_schedules_select_all"
  on public.course_schedules for select
  using (is_active = true or public.is_admin() or auth.uid() = instructor_id);

create policy "course_schedules_admin_write"
  on public.course_schedules for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "schedule_exceptions_select_all"
  on public.schedule_exceptions for select
  using (true);

create policy "schedule_exceptions_insert_instructor_or_admin"
  on public.schedule_exceptions for insert
  with check (
    public.is_admin()
    or exists (
      select 1 from public.course_schedules cs
      where cs.id = schedule_exceptions.schedule_id
        and cs.instructor_id = auth.uid()
    )
  );

create policy "schedule_exceptions_delete_admin"
  on public.schedule_exceptions for delete
  using (public.is_admin());
