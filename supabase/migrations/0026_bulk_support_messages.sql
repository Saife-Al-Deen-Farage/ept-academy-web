-- Allow admin to send targeted or broadcast support messages to selected users

create or replace function public.send_bulk_support_message(
  p_student_ids uuid[],
  p_body text
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_count integer := 0;
begin
  if v_uid is null or not public.is_admin() then
    raise exception 'Admin permission required';
  end if;

  if p_body is null or length(trim(p_body)) = 0 then
    raise exception 'Message body is required';
  end if;

  insert into public.support_messages (
    student_id,
    sender_id,
    sender_role,
    body,
    is_read_by_admin,
    is_read_by_student
  )
  select
    u_id,
    v_uid,
    'admin',
    trim(p_body),
    true,
    false
  from unnest(p_student_ids) as u_id
  where u_id is not null;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

grant execute on function public.send_bulk_support_message(uuid[], text) to authenticated;

notify pgrst, 'reload schema';
