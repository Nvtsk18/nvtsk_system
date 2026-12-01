-- Older clients and receipt IDs keep the original three-argument contract.
-- Store the operation separately so list_evidence keeps its existing response shape.
create schema if not exists nvtsk_private;
create table nvtsk_private.evidence_registrations (
  uploader uuid not null references auth.users(id),
  operation_id uuid not null,
  evidence_id uuid not null unique references public.evidence_files(id) on delete cascade,
  primary key (uploader, operation_id)
);
alter table nvtsk_private.evidence_registrations enable row level security;
revoke all on nvtsk_private.evidence_registrations from public, anon, authenticated;

create function public.register_evidence(
  p_case uuid, p_shard uuid, p_filename text, p_operation uuid,
  p_recover_legacy boolean default false
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  saved public.evidence_files%rowtype;
  candidates uuid[];
  receipt uuid;
begin
  if actor is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if p_operation is null or p_filename is null or length(trim(p_filename)) not between 1 and 255 then
    raise exception 'Invalid evidence operation' using errcode = '22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text || ':' || p_operation::text, 0));
  select f.* into saved from nvtsk_private.evidence_registrations r
    join public.evidence_files f on f.id = r.evidence_id
    where r.uploader = actor and r.operation_id = p_operation;
  if found then
    if saved.uploader <> actor or not public.evidence_access(saved.id::text, true) then
      raise exception 'Evidence unavailable' using errcode = '42501';
    end if;
    if saved.case_id is distinct from p_case or saved.shard_id is distinct from p_shard
      or saved.filename is distinct from p_filename then
      raise exception 'Evidence operation has different parameters' using errcode = '22023';
    end if;
    return saved.id;
  end if;
  if p_recover_legacy then
    -- RC13 persisted a marker without an ID. Only a single matching, unuploaded
    -- row of this installer may be adopted. Never guess which receipt to use.
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
      'legacy:' || actor::text || ':' || p_case::text || ':' || coalesce(p_shard::text, ''), 0));
    select array_agg(f.id) into candidates from public.evidence_files f
      where f.uploader = actor and f.case_id = p_case and f.shard_id is not distinct from p_shard
        and public.evidence_access(f.id::text, true)
        and not exists (select 1 from nvtsk_private.evidence_registrations r where r.evidence_id = f.id)
        and not exists (select 1 from storage.objects o where o.bucket_id = 'nvtsk-evidence' and o.name = f.id::text);
    if cardinality(candidates) > 0 then
      select array_agg(f.id) into candidates from public.evidence_files f
        where f.id = any(candidates) and f.filename = p_filename;
      if coalesce(cardinality(candidates), 0) <> 1 then
        raise exception 'Cannot identify the original file' using errcode = '22023';
      end if;
      receipt := candidates[1];
    end if;
  end if;
  if receipt is null then
    -- Reuse the established membership, assignment, filename and Case/Shard checks.
    receipt := public.register_evidence(p_case, p_shard, p_filename);
  end if;
  insert into nvtsk_private.evidence_registrations (uploader, operation_id, evidence_id)
    values (actor, p_operation, receipt);
  return receipt;
end $$;
revoke all on function public.register_evidence(uuid, uuid, text, uuid, boolean) from public, anon;
grant execute on function public.register_evidence(uuid, uuid, text, uuid, boolean) to authenticated;
