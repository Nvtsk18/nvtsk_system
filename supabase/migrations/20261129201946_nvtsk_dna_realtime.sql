create table public.dna_revisions(workspace_id uuid primary key references public.workspaces(id) on delete cascade, revision bigint not null default 1);
alter table public.dna_revisions enable row level security;
revoke all on public.dna_revisions from anon,authenticated;
grant select on public.dna_revisions to authenticated;
create policy dna_revision_members on public.dna_revisions for select to authenticated using (exists(select 1 from public.workspace_members m where m.workspace_id=dna_revisions.workspace_id and m.user_id=auth.uid()));
alter publication supabase_realtime add table public.dna_revisions;
create function public.dna_invalidate() returns trigger language plpgsql security definer set search_path='' as $$
declare row_data jsonb; w uuid;
begin
row_data:=case when tg_op='DELETE' then to_jsonb(old) else to_jsonb(new) end;
if row_data ? 'workspace_id' then w:=(row_data->>'workspace_id')::uuid;
elsif row_data ? 'case_id' then select workspace_id into w from public.cases where id=(row_data->>'case_id')::uuid;
elsif row_data ? 'shard_id' then select c.workspace_id into w from public.shards s join public.cases c on c.id=s.case_id where s.id=(row_data->>'shard_id')::uuid;
elsif row_data ? 'team_id' then select workspace_id into w from public.teams where id=(row_data->>'team_id')::uuid;
elsif row_data ? 'forecast_id' then select c.workspace_id into w from public.learning_forecasts f join public.cases c on c.id=f.case_id where f.id=(row_data->>'forecast_id')::uuid;
end if;
if w is not null and exists(select 1 from public.workspaces where id=w) then
insert into public.dna_revisions(workspace_id) values(w) on conflict(workspace_id) do update set revision=public.dna_revisions.revision+1;
end if;
return null;
end $$;
revoke all on function public.dna_invalidate() from public,anon,authenticated;
do $$ declare t text; begin
foreach t in array array['cases','shards','case_payments','merit_ledger','work_logs','inventory','material_reservations','teams','team_members','learning_forecasts','learning_results','learning_feedback','grid_availability','agreements','case_expenses','case_team_assignments','assets','asset_bookings','workspace_members'] loop
execute format('create trigger dna_invalidate after insert or update or delete on public.%I for each row execute function public.dna_invalidate()',t);
end loop;
end $$;
