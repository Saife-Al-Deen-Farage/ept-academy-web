-- Track how many times a student prints their certificate and which platforms they share it on

alter table public.certificates
  add column if not exists print_count integer not null default 0,
  add column if not exists share_counts jsonb not null default '{}'::jsonb;

create or replace function public.track_certificate_action(
  p_certificate_id uuid,
  p_action text,
  p_platform text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return;
  end if;

  if p_action = 'print' then
    update public.certificates
    set print_count = coalesce(print_count, 0) + 1
    where id = p_certificate_id
      and student_id = v_uid;
  elsif p_action = 'share'
    and p_platform in ('linkedin', 'whatsapp', 'facebook', 'email') then
    update public.certificates
    set share_counts = jsonb_set(
      coalesce(share_counts, '{}'::jsonb),
      array[p_platform],
      to_jsonb(coalesce((coalesce(share_counts, '{}'::jsonb) ->> p_platform)::integer, 0) + 1),
      true
    )
    where id = p_certificate_id
      and student_id = v_uid;
  end if;
end;
$$;

grant execute on function public.track_certificate_action(uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
