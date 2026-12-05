create table public.grid_posts (
  id uuid primary key,
  workspace_id uuid not null references public.workspaces(id),
  author uuid not null default auth.uid() references auth.users(id),
  body text not null check (length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index grid_posts_workspace_time on public.grid_posts(workspace_id,created_at desc,id);
alter table public.grid_posts enable row level security;
revoke all on public.grid_posts from public,anon,authenticated;
grant select, insert(id,workspace_id,body) on public.grid_posts to authenticated;
create policy grid_posts_read on public.grid_posts for select to authenticated
using (public.dna_revision_member(workspace_id));
create policy grid_posts_create on public.grid_posts for insert to authenticated
with check (author=(select auth.uid()) and public.dna_revision_member(workspace_id));

create function public.publish_grid_post(w uuid,i uuid,message text)
returns uuid language plpgsql security invoker set search_path='' as $$
begin
  insert into public.grid_posts (id,workspace_id,body) values(i,w,btrim(message))
  on conflict(id) do nothing;
  if not exists (select 1 from public.grid_posts p
    where p.id=i and p.workspace_id=w and p.author=auth.uid() and p.body=btrim(message))
  then raise exception 'Post reference unavailable'; end if;
  return i;
end $$;
revoke all on function public.publish_grid_post(uuid,uuid,text) from public,anon;
grant execute on function public.publish_grid_post(uuid,uuid,text) to authenticated;

create function public.workspace_grid_feed(w uuid)
returns table(id uuid,author uuid,body text,created_at timestamptz)
language sql stable security invoker set search_path='' as $$
 select p.id,p.author,p.body,p.created_at from public.grid_posts p
 where p.workspace_id=w order by p.created_at desc,p.id limit 50;
$$;
revoke all on function public.workspace_grid_feed(uuid) from public,anon;
grant execute on function public.workspace_grid_feed(uuid) to authenticated;
