create function public.my_workspaces()
returns table (id uuid, name text)
language sql stable security definer set search_path = ''
as $$
  select w.id, w.name
  from public.workspace_members m
  join public.workspaces w on w.id=m.workspace_id
  where m.user_id=(select auth.uid())
  order by w.name,w.id;
$$;
revoke all on function public.my_workspaces() from public,anon;
grant execute on function public.my_workspaces() to authenticated;
