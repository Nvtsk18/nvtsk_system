create policy nvtsk_dialog_realtime_read on realtime.messages for select to authenticated using (case when realtime.topic() ~ '^dialog:[0-9a-fA-F-]{36}$' then public.dialog_access(substring(realtime.topic() from 8)::uuid) else false end);
create function public.notify_dialog_change() returns trigger language plpgsql security definer set search_path='' as $$ begin perform realtime.send('{}'::jsonb,'changed','dialog:'||new.dialog_id::text,true); return new; end $$;
revoke all on function public.notify_dialog_change() from public,anon,authenticated;
create trigger notify_dialog_change after insert on public.messages for each row execute function public.notify_dialog_change();;
