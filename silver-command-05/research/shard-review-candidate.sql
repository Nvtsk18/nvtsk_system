-- Isolated QA candidate. Not a production migration.
begin;
alter table public.shards add column review_revision integer not null default 0 check(review_revision>=0), add column review_note text check(length(review_note)<=2000);
create table public.shard_review_history(
 shard_id uuid not null references public.shards(id),
 revision integer not null check(revision>0),
 returned_by uuid not null references auth.users(id),
 prior_status text not null check(prior_status in ('submitted','master_accepted')),
 prior_evidence jsonb not null,
 reason text not null check(length(btrim(reason)) between 1 and 2000),
 returned_at timestamptz not null default now(),
 primary key(shard_id,revision)
);
alter table public.shard_review_history enable row level security;
revoke all on public.shard_review_history from public,anon,authenticated;
create or replace function public.tx_advance_shard(p_id uuid,p_action text,p_evidence jsonb default null,p_tag text default null) returns text language plpgsql security definer set search_path='' as $$ declare s public.shards%rowtype; w uuid; r text; begin select * into s from public.shards where id=p_id for update; if not found then raise exception 'Unknown shard'; end if; select workspace_id into w from public.cases where id=s.case_id; select role into r from public.workspace_members where workspace_id=w and user_id=auth.uid(); if r is null then raise exception 'Access denied' using errcode='42501'; end if; if s.review_revision<>0 then raise exception 'Versioned review required'; end if; if p_action='submit' and s.status='reserved' and s.member_id=auth.uid() then if p_evidence is null or jsonb_typeof(p_evidence)<>'array' then raise exception 'Evidence required'; end if; if jsonb_array_length(p_evidence)=0 then raise exception 'Evidence required'; end if; update public.shards set status='submitted',evidence=p_evidence where id=p_id; return 'submitted'; elsif p_action='master_accept' and s.status='submitted' and r in ('owner','manager') then update public.shards set status='master_accepted' where id=p_id; return 'master_accepted'; elsif p_action='client_accept' and s.status='master_accepted' and r='owner' then if p_tag is null or p_tag not in ('HAND','HEAD','MASTER') then raise exception 'Invalid tag'; end if; insert into public.merit_ledger(shard_id,member_id,amount_cents,tag) values(s.id,s.member_id,s.value_cents,p_tag); update public.shards set status='accepted',tag=p_tag where id=p_id; return 'accepted'; end if; raise exception 'Invalid transition or access denied'; end $$;
create function public.shard_review_action(p_workspace uuid,p_operation uuid,p_id uuid,p_revision integer,p_expected_status text,p_action text,p_evidence jsonb default null,p_tag text default null,p_reason text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); s public.shards%rowtype; r text; prev public.operation_receipts%rowtype; payload jsonb; result jsonb;
begin
 if u is null or p_operation is null or p_id is null or p_revision is null or p_revision<0 or p_expected_status is null then raise exception 'Invalid review request';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text||p_operation::text,0));
 select sh.* into s from public.shards sh join public.cases c on c.id=sh.case_id where sh.id=p_id and c.workspace_id=p_workspace for update of sh;
 if not found then raise exception 'Access denied' using errcode='42501';end if;
 select role into r from public.workspace_members where workspace_id=p_workspace and user_id=u;
 if r is null or (r not in ('owner','manager') and s.member_id<>u) then raise exception 'Access denied' using errcode='42501';end if;
 payload:=jsonb_build_object('id',p_id,'revision',p_revision,'status',p_expected_status,'action',p_action,'evidence',p_evidence,'tag',p_tag,'reason',p_reason);
 select * into prev from public.operation_receipts where actor=u and operation_id=p_operation;
 if found then
  if prev.workspace_id<>p_workspace or prev.command<>'review' or prev.payload<>payload then raise exception 'Operation conflict';end if;
  return prev.result;
 end if;
 if s.review_revision<>p_revision or s.status<>p_expected_status then raise exception 'Review version changed';end if;
 if p_action='return' then
  if not ((s.status='submitted' and r in ('owner','manager')) or (s.status='master_accepted' and r='owner')) then raise exception 'Return not allowed';end if;
  if length(btrim(coalesce(p_reason,''))) not between 1 and 2000 then raise exception 'Reason required';end if;
  if exists(select 1 from public.merit_ledger where shard_id=s.id) then raise exception 'Already accepted';end if;
  insert into public.shard_review_history(shard_id,revision,returned_by,prior_status,prior_evidence,reason) values(s.id,s.review_revision+1,u,s.status,s.evidence,btrim(p_reason));
  update public.shards set status='reserved',evidence=null,tag=null,review_revision=s.review_revision+1,review_note=btrim(p_reason) where id=s.id returning * into s;
 elsif p_action='submit' and s.review_revision>0 and s.status='reserved' and s.member_id=u then
  if p_evidence is null or jsonb_typeof(p_evidence)<>'array' then raise exception 'Evidence required';end if;
  if jsonb_array_length(p_evidence)=0 then raise exception 'Evidence required';end if;
  if exists(select 1 from public.shard_review_history h cross join lateral jsonb_array_elements_text(h.prior_evidence) old_file cross join lateral jsonb_array_elements_text(p_evidence) new_file where h.shard_id=s.id and old_file.value=new_file.value) then raise exception 'New evidence required';end if;
  update public.shards set status='submitted',evidence=p_evidence where id=s.id returning * into s;
 elsif p_action='master_accept' and s.review_revision>0 and s.status='submitted' and r in ('owner','manager') then
  update public.shards set status='master_accepted' where id=s.id returning * into s;
 elsif p_action='client_accept' and s.review_revision>0 and s.status='master_accepted' and r='owner' then
  if p_tag is null or p_tag not in ('HAND','HEAD','MASTER') then raise exception 'Invalid tag';end if;
  insert into public.merit_ledger(shard_id,member_id,amount_cents,tag) values(s.id,s.member_id,s.value_cents,p_tag);
  update public.shards set status='accepted',tag=p_tag where id=s.id returning * into s;
 else raise exception 'Invalid review transition or access denied';
 end if;
 result:=jsonb_build_object('id',s.id,'status',s.status,'revision',s.review_revision);
 insert into public.operation_receipts values(u,p_operation,p_workspace,'review',payload,result);
 return result;
end $$;
revoke all on function public.shard_review_action(uuid,uuid,uuid,integer,text,text,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.shard_review_action(uuid,uuid,uuid,integer,text,text,jsonb,text,text) to authenticated;
notify pgrst,'reload schema';
commit;
