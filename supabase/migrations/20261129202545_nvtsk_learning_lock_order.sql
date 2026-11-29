create or replace function public.learning_confirm_result(f uuid,u numeric) returns void language plpgsql security definer set search_path='' as $$
declare c uuid;w uuid;m bigint;
begin
select x.case_id,k.workspace_id into c,w from public.learning_forecasts x join public.cases k on k.id=x.case_id where x.id=f;
if not coalesce(public.resource_manager(w),false) then raise exception 'Access denied';end if;
perform 1 from public.cases where id=c for update;
if not exists(select 1 from public.shards where case_id=c) or exists(select 1 from public.shards where case_id=c and status<>'accepted') then raise exception 'Case not fully accepted';end if;
select coalesce(sum(l.minutes),0) into m from public.work_logs l join public.shards s on s.id=l.shard_id where s.case_id=c and l.confirmed;
insert into public.learning_results(forecast_id,actual_units,actual_minutes,confirmed_by) values(f,u,m,auth.uid());
end $$;
create or replace function public.confirm_work(i uuid) returns void language plpgsql security definer set search_path='' as $$
declare cid uuid;w uuid;
begin
select c.id,c.workspace_id into cid,w from public.work_logs l join public.shards s on s.id=l.shard_id join public.cases c on c.id=s.case_id where l.id=i and l.worker<>auth.uid();
if not coalesce(public.resource_manager(w),false) then raise exception 'Confirmation denied';end if;
perform 1 from public.cases where id=cid for update;
update public.work_logs set confirmed=true where id=i and not confirmed;
if not found then raise exception 'Confirmation denied';end if;
end $$;
