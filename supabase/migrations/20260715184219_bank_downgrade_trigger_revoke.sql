-- Trigger functions fire as the table owner and need no direct EXECUTE grant.
-- Revoke it so the function is not a callable RPC (clears advisors 0028/0029).
revoke execute on function public.mark_excess_connections_on_downgrade() from public, anon, authenticated;
