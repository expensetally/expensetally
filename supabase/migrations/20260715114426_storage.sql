insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false), ('inbound-mail', 'inbound-mail', false)
on conflict (id) do nothing;

-- Originals are retained permanently: owners may add and read,
-- never update or delete. No policies at all for inbound-mail
-- (service role only).
create policy "receipts_objects_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "receipts_objects_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
