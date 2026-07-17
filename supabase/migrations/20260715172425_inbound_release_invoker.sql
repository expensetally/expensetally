-- Replace the SECURITY DEFINER release RPC with a column-scoped UPDATE grant +
-- owner RLS policy, and make the function SECURITY INVOKER. Users can flip only
-- release_requested_at, only on their own quarantined rows. Clears advisor 0029.
grant update (release_requested_at) on public.inbound_emails to authenticated;

create policy "inbound_emails_update_release_own" on public.inbound_emails
  for update to authenticated
  using ((select auth.uid()) = user_id and status = 'quarantined')
  with check ((select auth.uid()) = user_id);

create or replace function public.request_email_release(email_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.inbound_emails
    set release_requested_at = now()
    where id = email_id
      and user_id = (select auth.uid())
      and status = 'quarantined';
end;
$$;
revoke execute on function public.request_email_release(uuid) from public, anon;
grant execute on function public.request_email_release(uuid) to authenticated;
