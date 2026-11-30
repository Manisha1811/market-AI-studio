-- Save a content item and record why it changed (edit / regenerate / restore) in its history.
-- SECURITY INVOKER: the caller's own permissions (RLS) apply, exactly as a direct update would.
create or replace function public.save_content_item(p_id uuid, p_data jsonb, p_platform text, p_reason text default 'edit')
returns public.content_items language plpgsql security invoker set search_path = '' as $$
declare r public.content_items;
begin
  if p_reason not in ('edit','regenerate','restore') then raise exception 'invalid reason'; end if;
  perform set_config('marketai.change_reason', p_reason, true);
  update public.content_items set data = p_data, platform = p_platform where id = p_id returning * into r;
  if not found then raise exception 'not found or not allowed' using errcode = '42501'; end if;
  return r;
end $$;
revoke all on function public.save_content_item from public, anon;
grant execute on function public.save_content_item to authenticated;
