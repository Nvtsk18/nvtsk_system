-- A lost response must not cause a second payment or an ambiguous upload to another Shard.
create function public.evidence_receipt(p_case uuid, p_shard uuid, p_id uuid)
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.evidence_files f
    where f.id = p_id and f.case_id = p_case and f.shard_id is not distinct from p_shard
      and f.uploader = auth.uid() and public.evidence_access(f.id::text, true)
  ) then raise exception 'Evidence unavailable' using errcode='42501'; end if;
  return exists (select 1 from storage.objects where bucket_id='nvtsk-evidence' and name=p_id::text);
end $$;
revoke all on function public.evidence_receipt(uuid,uuid,uuid) from public,anon;
grant execute on function public.evidence_receipt(uuid,uuid,uuid) to authenticated;

create or replace function public.record_payment(p_id uuid,p_shard uuid,p_amount bigint)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  work public.shards%rowtype;
  previous public.case_payments%rowtype;
  reserved numeric;
begin
  select * into work from public.shards where id=p_shard for update;
  if not exists (
    select 1 from public.cases c join public.workspace_members m on m.workspace_id=c.workspace_id
    where c.id=work.case_id and m.user_id=auth.uid() and m.role='owner'
  ) then raise exception 'Access denied' using errcode='42501'; end if;
  select * into previous from public.case_payments where id=p_id;
  if found then
    if previous.shard_id=p_shard and previous.payer=auth.uid() and previous.amount_cents=p_amount then return p_id; end if;
    raise exception 'Payment reference conflicts with another request';
  end if;
  select coalesce(sum(amount_cents),0) into reserved from public.case_payments where shard_id=p_shard;
  if work.status<>'accepted' or work.member_id=auth.uid() or p_amount is null or p_amount<=0
     or p_amount>work.value_cents-reserved then raise exception 'Invalid payment'; end if;
  insert into public.case_payments(id,shard_id,payer,amount_cents) values(p_id,p_shard,auth.uid(),p_amount);
  return p_id;
end $$;

create or replace function public.confirm_payment(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.case_payments p
    join public.shards s on s.id=p.shard_id join public.cases c on c.id=s.case_id
    join public.workspace_members m on m.workspace_id=c.workspace_id and m.user_id=auth.uid()
    where p.id=p_id and s.member_id=auth.uid() and p.payer<>auth.uid() for update of p;
  if not found then raise exception 'Confirmation denied' using errcode='42501'; end if;
  update public.case_payments set confirmed_at=now() where id=p_id and confirmed_at is null;
end $$;
revoke all on function public.record_payment(uuid,uuid,bigint),public.confirm_payment(uuid) from public,anon;
grant execute on function public.record_payment(uuid,uuid,bigint),public.confirm_payment(uuid) to authenticated;
