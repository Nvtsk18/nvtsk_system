create function public.dna_revision_member(p_workspace uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.workspace_members m
 where m.workspace_id=p_workspace and m.user_id=auth.uid());
$$;
revoke all on function public.dna_revision_member(uuid) from public,anon,authenticated;
grant execute on function public.dna_revision_member(uuid) to authenticated;
alter policy dna_revision_members on public.dna_revisions
 using (public.dna_revision_member(workspace_id));
