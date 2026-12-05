alter table public.case_payments add column bank_reference text;
create unique index case_payments_bank_reference_unique on public.case_payments(payer,bank_reference) where bank_reference is not null;
create function public.record_bank_payment(p_id uuid,p_shard uuid,p_amount bigint,p_reference text)
returns uuid language plpgsql security definer set search_path='' as $$
declare ref text; old public.case_payments%rowtype;
begin
ref:=lower(btrim(p_reference));
if ref is null or length(ref)<3 or length(ref)>200 then raise exception 'Invalid bank reference'; end if;
if not exists(select 1 from public.shards s join public.cases c on c.id=s.case_id join public.workspace_members m on m.workspace_id=c.workspace_id where s.id=p_shard and m.user_id=auth.uid() and m.role='owner') then raise exception 'Access denied' using errcode='42501'; end if;
perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(auth.uid()::text||':'||ref,0));
select * into old from public.case_payments where payer=auth.uid() and bank_reference=ref;
if found then
 if old.shard_id=p_shard and old.amount_cents=p_amount then return old.id; end if;
 raise exception 'Bank reference already used';
end if;
perform public.record_payment(p_id,p_shard,p_amount);
update public.case_payments set bank_reference=ref where id=p_id and bank_reference is null;
if not found then raise exception 'Payment reference conflict'; end if;
return p_id;
end $$;
create function public.payment_history(p_case uuid)
returns jsonb language sql stable security definer set search_path='' as $$
select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'shard_id',p.shard_id,'amount_cents',p.amount_cents,'bank_reference',p.bank_reference,'confirmed_at',p.confirmed_at) order by p.confirmed_at desc nulls first,p.id),'[]'::jsonb)
from public.case_payments p join public.shards s on s.id=p.shard_id join public.cases c on c.id=s.case_id join public.workspace_members m on m.workspace_id=c.workspace_id and m.user_id=auth.uid()
where c.id=p_case and (m.role='owner' or s.member_id=auth.uid());
$$;
revoke all on function public.record_bank_payment(uuid,uuid,bigint,text),public.payment_history(uuid) from public,anon;
grant execute on function public.record_bank_payment(uuid,uuid,bigint,text),public.payment_history(uuid) to authenticated;
revoke execute on function public.record_payment(uuid,uuid,bigint) from authenticated;
