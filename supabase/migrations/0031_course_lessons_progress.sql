-- Online Course Lessons (YouTube / Playlist / Google Drive PDF) & Progress Tracking

create table if not exists public.course_lessons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title_ar text not null,
  lesson_type text not null default 'video' check (lesson_type in ('video', 'playlist', 'pdf', 'link')),
  content_url text not null,
  is_free_preview boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists course_lessons_course_id_idx on public.course_lessons(course_id, sort_order);

create table if not exists public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.course_lessons(id) on delete cascade,
  completed_at timestamptz not null default now(),
  unique (user_id, lesson_id)
);

create index if not exists lesson_progress_user_id_idx on public.lesson_progress(user_id);

alter table public.course_lessons enable row level security;
alter table public.lesson_progress enable row level security;

drop policy if exists "anyone_read_course_lessons" on public.course_lessons;
create policy "anyone_read_course_lessons"
  on public.course_lessons for select
  using (true);

drop policy if exists "admins_manage_course_lessons" on public.course_lessons;
create policy "admins_manage_course_lessons"
  on public.course_lessons for all
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "users_manage_own_lesson_progress" on public.lesson_progress;
create policy "users_manage_own_lesson_progress"
  on public.lesson_progress for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

notify pgrst, 'reload schema';
