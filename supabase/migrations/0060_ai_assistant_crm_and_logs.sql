create table if not exists public.ai_chat_logs (
  id uuid primary key default gen_random_uuid(),
  session_id text not null,
  user_id uuid references public.profiles(id) on delete set null,
  visitor_name text not null default '',
  visitor_phone text not null default '',
  user_message text not null,
  assistant_reply text not null,
  detected_intent text not null default 'general',
  interested_item text not null default '',
  escalated boolean not null default false,
  escalation_resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_chat_logs_created_at on public.ai_chat_logs (created_at desc);
create index if not exists idx_ai_chat_logs_user_id on public.ai_chat_logs (user_id, created_at desc) where user_id is not null;
create index if not exists idx_ai_chat_logs_escalated on public.ai_chat_logs (created_at desc) where escalated = true and escalation_resolved = false;

alter table public.ai_chat_logs enable row level security;

drop policy if exists ai_chat_logs_insert on public.ai_chat_logs;
create policy ai_chat_logs_insert
  on public.ai_chat_logs for insert
  to anon, authenticated
  with check (user_id is null or user_id = auth.uid() or public.is_admin());

drop policy if exists ai_chat_logs_select_own_or_admin on public.ai_chat_logs;
create policy ai_chat_logs_select_own_or_admin
  on public.ai_chat_logs for select
  to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists ai_chat_logs_admin_manage on public.ai_chat_logs;
create policy ai_chat_logs_admin_manage
  on public.ai_chat_logs for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create table if not exists public.ai_followups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null default 'followup' check (kind in ('followup', 'feedback')),
  topic text not null default '',
  custom_instruction text not null default '',
  scheduled_for timestamptz not null default now(),
  status text not null default 'scheduled' check (status in ('scheduled', 'sent', 'replied', 'cancelled')),
  sent_message text not null default '',
  sent_at timestamptz,
  student_feedback text not null default '',
  replied_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_ai_followups_due on public.ai_followups (scheduled_for asc) where status = 'scheduled';
create index if not exists idx_ai_followups_user on public.ai_followups (user_id, created_at desc);

alter table public.ai_followups enable row level security;

drop policy if exists ai_followups_admin_all on public.ai_followups;
create policy ai_followups_admin_all
  on public.ai_followups for all
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists ai_followups_student_select on public.ai_followups;
create policy ai_followups_student_select
  on public.ai_followups for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists ai_followups_student_reply on public.ai_followups;
create policy ai_followups_student_reply
  on public.ai_followups for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Safe RPC: deliver any due scheduled follow-ups for the currently signed-in student
create or replace function public.deliver_due_student_followups()
returns integer
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_uid uuid := auth.uid();
  v_name text := '';
  v_first text := 'صديقنا';
  v_row record;
  v_msg text;
  v_count integer := 0;
begin
  if v_uid is null then
    return 0;
  end if;

  select coalesce(full_name, '') into v_name from public.profiles where id = v_uid;
  v_first := coalesce(nullif(split_part(trim(v_name), ' ', 1), ''), 'صديقنا');

  for v_row in
    select *
    from public.ai_followups
    where user_id = v_uid
      and status = 'scheduled'
      and scheduled_for <= now()
    order by scheduled_for asc
    limit 5
  loop
    if coalesce(trim(v_row.sent_message), '') <> '' then
      v_msg := v_row.sent_message;
    elsif v_row.kind = 'feedback' then
      v_msg := 'أهلاً يا ' || v_first || ' 🌟 حابين نسمع رأيك الصادق وتقييمك لتجربتك معنا في أكاديمية EPT' ||
        case when trim(v_row.topic) <> '' then ' بخصوص (' || trim(v_row.topic) || ')' else '' end ||
        ' — إيه أكتر حاجة عجبتك وإيه اللي تحب نطوره؟';
    else
      v_msg := 'أهلاً يا ' || v_first || ' 👋 افتكرتك بخصوص سؤالك السابق عن ' ||
        coalesce(nullif(trim(v_row.topic), ''), 'دورات أكاديمية EPT') ||
        ' — لو لسه محتار في أي تفصيلة أو حابب تحجز بديبوزيت 200 ج.م بس أنا موجود أساعدك فوراً!';
    end if;

    insert into public.support_messages (
      student_id, sender_id, sender_role, body, is_read_by_admin, is_read_by_student
    )
    values (
      v_uid,
      coalesce(v_row.created_by, v_uid),
      'admin',
      v_msg,
      true,
      false
    );

    update public.ai_followups
    set status = 'sent', sent_message = v_msg, sent_at = now()
    where id = v_row.id;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;
