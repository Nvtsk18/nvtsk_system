
-- QA candidate only; apply after grid-network-schema-draft.sql on isolated DB.
begin;
drop index grid_private.one_live_application;
create unique index grid_one_application on grid_private.applications(listing_id,role_id,kind,representative);
alter table grid_private.applications add column representative_label text not null default '';
alter table grid_private.applications add column approved_summary jsonb;
alter table grid_private.listings add column starts_on date;
create table grid_private.case_create_receipts(case_id uuid primary key references public.cases(id), actor uuid not null references auth.users(id), request jsonb not null);
alter table grid_private.case_create_receipts enable row level security;
revoke all on grid_private.case_create_receipts from public,anon,authenticated;
create function grid_private.owns(u uuid,c uuid) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from public.cases x join public.workspace_members m on m.workspace_id=x.workspace_id where x.id=c and m.user_id=u and m.role='owner')
$$;
create function grid_private.reps(u uuid) returns table(kind text,id uuid,label text) language sql stable set search_path='' as $$
 select 'individual'::text,u,'От себя'::text where u is not null
 union all select 'company',w.id,'Компания · '||w.name from public.workspaces w join public.workspace_members m on m.workspace_id=w.id where m.user_id=u and m.role='owner'
 union all select 'team',t.id,'Бригада · '||t.name from public.teams t join public.workspace_members m on m.workspace_id=t.workspace_id where m.user_id=u and m.role in ('owner','manager') and exists(select 1 from public.team_members tm where tm.team_id=t.id and tm.user_id=u and tm.left_at is null)
$$;
create function public.grid_network_snapshot() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or not exists(select 1 from auth.users where id=u) then raise exception 'Access denied' using errcode='42501';end if;
 return jsonb_build_object(
 'listings',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'title',l.title,'description',l.description,'region',l.region,'status',l.status,'starts_on',l.starts_on,'roles',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'name',r.name,'remaining',greatest(0,r.capacity-(select count(*) from grid_private.applications a where a.role_id=r.id and a.status='approved')))) from grid_private.roles r where r.listing_id=l.id),'[]'::jsonb)) order by l.created_at desc) from grid_private.listings l where l.visible and l.status<>'draft'),'[]'::jsonb),
 'recent',coalesce((select jsonb_agg(jsonb_build_object('id',l.id,'title',case when l.visible and l.status<>'draft' then l.title end,'viewed_at',v.viewed_at) order by v.viewed_at desc) from grid_private.views v join grid_private.listings l on l.id=v.listing_id where v.user_id=u),'[]'::jsonb),
 'applications',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'listing',l.id,'role_id',a.role_id,'kind',a.kind,'representative',a.representative,'title',case when a.status='approved' then coalesce(a.approved_summary->>'title','Подтверждённый проект') when l.visible and l.status<>'draft' then l.title else 'Скрытый объект' end,'description',case when a.status='approved' then a.approved_summary->>'description' end,'region',case when a.status='approved' then a.approved_summary->>'region' end,'starts_on',case when a.status='approved' then a.approved_summary->>'starts_on' end,'role',r.name,'status',a.status,'representative_label',a.representative_label)) from grid_private.applications a join grid_private.listings l on l.id=a.listing_id join grid_private.roles r on r.id=a.role_id where a.actor_id=u),'[]'::jsonb),
 'incoming',coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'listing',l.id,'role_id',a.role_id,'title',l.title,'role',r.name,'status',a.status,'representative_label',a.representative_label)) from grid_private.applications a join grid_private.listings l on l.id=a.listing_id join grid_private.roles r on r.id=a.role_id where grid_private.owns(u,l.case_id)),'[]'::jsonb),
 'representations',coalesce((select jsonb_agg(to_jsonb(x)) from grid_private.reps(u) x),'[]'::jsonb),
 'owned_workspaces',coalesce((select jsonb_agg(workspace_id) from public.workspace_members where user_id=u and role='owner'),'[]'::jsonb),
 'owned_cases',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'label','Case '||left(c.id::text,8),'listing',l.id,'title',l.title,'description',l.description,'region',l.region,'status',l.status,'visible',l.visible,'starts_on',l.starts_on,'roles',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'name',r.name,'capacity',r.capacity)) from grid_private.roles r where r.listing_id=l.id),'[]'::jsonb))) from public.cases c left join grid_private.listings l on l.case_id=c.id where grid_private.owns(u,c.id)),'[]'::jsonb)
 );
end $$;
create function public.grid_network_action(action text,payload jsonb) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); l grid_private.listings%rowtype; a grid_private.applications%rowtype; r grid_private.roles%rowtype; c uuid; lid uuid; rid uuid; rep uuid; k text; lbl text; st text; role_name text; cap integer; item jsonb; vis boolean; w uuid; budget bigint; receipt grid_private.case_create_receipts%rowtype;
begin
 if u is null or not exists(select 1 from auth.users where id=u) then raise exception 'Access denied' using errcode='42501';end if;
 if jsonb_typeof(payload) is distinct from 'object' then raise exception 'Invalid payload';end if;
 if action='create_case' then
  c:=(payload->>'case_id')::uuid;w:=(payload->>'workspace')::uuid;
  if c is null or w is null or (payload->>'actor')::uuid is distinct from u or not exists(select 1 from public.workspace_members where workspace_id=w and user_id=u and role='owner') then raise exception 'Access denied' using errcode='42501';end if;
  budget:=(payload->>'budget_cents')::bigint;
  if budget is null or budget<=0 or budget>99999999999 or length(btrim(coalesce(payload->>'title',''))) not between 1 and 160 or length(coalesce(payload->>'region',''))>120 or length(coalesce(payload->>'description',''))>2000 then raise exception 'Invalid case';end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('nvtsk.create_case:'||c::text,0));
  select * into receipt from grid_private.case_create_receipts where case_id=c;
  if found then
   if receipt.actor<>u or receipt.request<>payload or not grid_private.owns(u,c) then raise exception 'Request mismatch' using errcode='42501';end if;
   return c;
  end if;
  perform public.tx_create_case(w,c,budget);
  insert into grid_private.listings(case_id,title,description,region,status,visible,starts_on) values(c,btrim(payload->>'title'),coalesce(payload->>'description',''),coalesce(payload->>'region',''),'draft',false,nullif(payload->>'starts_on','')::date);
  insert into grid_private.case_create_receipts values(c,u,payload);
  return c;
 end if;
 if action='publish' then
  c:=(payload->>'case_id')::uuid;
  if not grid_private.owns(u,c) then raise exception 'Access denied' using errcode='42501';end if;
  perform 1 from public.cases where id=c for no key update;
  if not grid_private.owns(u,c) then raise exception 'Access denied' using errcode='42501';end if;
  st:=payload->>'status';vis:=(payload->>'visible')::boolean;
  if st is null or st not in ('draft','open','late_registration','paused','in_progress','closed') or vis is null or (st='draft' and vis) then raise exception 'Invalid visibility';end if;
  select * into l from grid_private.listings where case_id=c for update;
  if not found then
   if jsonb_typeof(payload->'roles') is distinct from 'array' or jsonb_array_length(payload->'roles') not between 1 and 20 then raise exception 'Roles required';end if;
   insert into grid_private.listings(case_id,title,description,region,status,visible,starts_on) values(c,btrim(payload->>'title'),coalesce(payload->>'description',''),coalesce(payload->>'region',''),st,vis,nullif(payload->>'starts_on','')::date) returning id into lid;
   for item in select value from jsonb_array_elements(payload->'roles') loop
    role_name:=btrim(item->>'name');cap:=(item->>'capacity')::integer;
    insert into grid_private.roles(listing_id,name,capacity) values(lid,role_name,cap);
   end loop;
   return lid;
  end if;
  -- A newly created private Case has no roles yet. Set them at first publication.
  if not exists(select 1 from grid_private.roles where listing_id=l.id) then
   if jsonb_typeof(payload->'roles') is distinct from 'array' or jsonb_array_length(payload->'roles') not between 1 and 20 then raise exception 'Roles required';end if;
   for item in select value from jsonb_array_elements(payload->'roles') loop
    insert into grid_private.roles(listing_id,name,capacity) values(l.id,btrim(item->>'name'),(item->>'capacity')::integer);
   end loop;
  end if;
  -- Role editing deliberately disabled once roles exist; protects pending and approved slots.
  update grid_private.listings set title=btrim(payload->>'title'),description=coalesce(payload->>'description',''),region=coalesce(payload->>'region',''),status=st,visible=vis,starts_on=nullif(payload->>'starts_on','')::date where id=l.id;
  return l.id;
 end if;
 if action='decide' then
  select * into a from grid_private.applications where id=(payload->>'application')::uuid;
  if not found then raise exception 'Access denied' using errcode='42501';end if;
  select * into l from grid_private.listings where id=a.listing_id for update;
  if not grid_private.owns(u,l.case_id) then raise exception 'Access denied' using errcode='42501';end if;
  select * into a from grid_private.applications where id=a.id for update;
  st:=payload->>'decision';
  if st is null or st not in ('approved','declined') then raise exception 'Invalid decision';end if;
  if a.status=st then return a.id;end if;
  if a.status<>'pending' then raise exception 'Already decided';end if;
  if st='approved' then
   if not l.visible or l.status not in ('open','late_registration') then raise exception 'Applications closed';end if;
   if not exists(select 1 from grid_private.reps(a.actor_id) x where x.kind=a.kind and x.id=a.representative) then raise exception 'Representation no longer authorized';end if;
   select * into r from grid_private.roles where id=a.role_id;
   if (select count(*) from grid_private.applications where role_id=r.id and status='approved')>=r.capacity then raise exception 'Role full';end if;
  end if;
  update grid_private.applications set status=st,approved_summary=case when st='approved' then jsonb_build_object('title',l.title,'description',l.description,'region',l.region,'starts_on',l.starts_on) end where id=a.id;
  return a.id;
 end if;
 select * into l from grid_private.listings where id=(payload->>'listing')::uuid for update;
 if not found or not l.visible or l.status='draft' then raise exception 'Listing unavailable';end if;
 if action='view' then
  insert into grid_private.views(user_id,listing_id) values(u,l.id) on conflict(user_id,listing_id) do update set viewed_at=now();
  return l.id;
 end if;
 if action='apply' then
  rid:=(payload->>'role')::uuid;rep:=(payload->>'representative')::uuid;k:=payload->>'kind';
  select x.label into lbl from grid_private.reps(u) x where x.id=rep and x.kind=k;
  if not found then raise exception 'Access denied' using errcode='42501';end if;
  select * into r from grid_private.roles where id=rid and listing_id=l.id;
  if not found then raise exception 'Unknown role';end if;
  select * into a from grid_private.applications where listing_id=l.id and role_id=rid and kind=k and representative=rep;
  if found then
   if a.actor_id<>u then raise exception 'Representation already applied';end if;
   return a.id;
  end if;
  if l.status not in ('open','late_registration') then raise exception 'Applications closed';end if;
  if (select count(*) from grid_private.applications where role_id=rid and status='approved')>=r.capacity then raise exception 'Role full';end if;
  insert into grid_private.applications(listing_id,role_id,actor_id,kind,representative,representative_label) values(l.id,rid,u,k,rep,lbl) returning id into lid;
  insert into grid_private.views(user_id,listing_id) values(u,l.id) on conflict(user_id,listing_id) do update set viewed_at=now();
  return lid;
 end if;
 raise exception 'Unknown action';
end $$;
revoke all on all functions in schema grid_private from public,anon,authenticated;
revoke all on function public.grid_network_snapshot(),public.grid_network_action(text,jsonb) from public,anon,authenticated;
grant execute on function public.grid_network_snapshot(),public.grid_network_action(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
