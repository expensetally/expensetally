-- Mark connections of users inactive > N days as pending_removal (inactivity
-- teardown). Uses auth.users.last_sign_in_at (not reachable via PostgREST), so
-- it lives as a service-role SQL helper the reconcile worker calls.
create or replace function public.mark_inactive_connections(days integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  update public.bank_connections bc
    set status = 'pending_removal', removal_reason = 'inactivity'
    from auth.users au
    where bc.user_id = au.id and bc.status = 'active'
      and coalesce(au.last_sign_in_at, au.created_at) < now() - make_interval(days => days);
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.mark_inactive_connections(integer) from public, anon, authenticated;
grant execute on function public.mark_inactive_connections(integer) to service_role;

create or replace function public.mark_orphan_excess_connections()
returns integer language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  update public.bank_connections bc
    set status = 'pending_removal', removal_reason = 'reconciliation'
    where bc.status = 'active'
      and (select plan from public.users u where u.id = bc.user_id) = 'free'
      and bc.id <> (
        select id from public.bank_connections b2
        where b2.user_id = bc.user_id and b2.status = 'active'
        order by created_at asc limit 1
      );
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.mark_orphan_excess_connections() from public, anon, authenticated;
grant execute on function public.mark_orphan_excess_connections() to service_role;
