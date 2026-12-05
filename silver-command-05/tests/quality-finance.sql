begin;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); w uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); s uuid:=gen_random_uuid(); f uuid:=gen_random_uuid(); p uuid:=gen_random_uuid(); blocked boolean:=false;
begin
insert into auth.users(id,email,email_confirmed_at) values(a,a||'@example.invalid',now()),(b,b||'@example.invalid',now());
insert into public.workspaces(id,name) values(w,'QA rollback');
insert into public.workspace_members(workspace_id,user_id,role) values(w,a,'owner'),(w,b,'member');
perform set_config('request.jwt.claim.sub',a::text,true);
perform public.tx_create_case(w,c,200000);
perform public.tx_create_shard(c,s,b,144000);
perform set_config('request.jwt.claim.sub',b::text,true);
begin perform public.tx_advance_shard(s,'submit',jsonb_build_array(f),null); exception when others then if sqlerrm='Verified shard evidence required' then blocked:=true; else raise; end if; end;
if not blocked then raise exception 'Missing evidence accepted'; end if;
insert into public.evidence_files(id,case_id,shard_id,uploader,filename) values(f,c,s,b,'fixture.jpg');
insert into storage.objects(bucket_id,name) values('nvtsk-evidence',f::text);
perform public.tx_advance_shard(s,'submit',jsonb_build_array(f),null);
perform set_config('request.jwt.claim.sub',a::text,true);
perform public.tx_advance_shard(s,'master_accept',null,null);
perform public.tx_advance_shard(s,'client_accept',null,'HEAD');
if not exists(select 1 from public.merit_ledger where shard_id=s and amount_cents=144000 and member_id=b) then raise exception 'Merit mismatch'; end if;
perform public.record_payment(p,s,144000);
perform set_config('request.jwt.claim.sub',b::text,true);
perform public.confirm_payment(p);
if not exists(select 1 from public.case_payments where id=p and confirmed_at is not null) then raise exception 'Payment not confirmed'; end if;
end $$;
select 'PASS: evidence guard, acceptance, Merit, payment confirmation' as result;
rollback;