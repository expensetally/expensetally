-- Consistency with the worker RPC pattern (review finding M3).
grant execute on function public.enqueue_extraction() to service_role;
