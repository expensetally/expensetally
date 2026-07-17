create extension if not exists pgmq;
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

select pgmq.create('extraction');

-- Enqueue on receipt insert. Any capture channel that inserts a receipts row
-- gets extraction automatically.
create or replace function public.enqueue_extraction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pgmq.send(
    'extraction',
    jsonb_build_object(
      'receipt_id', new.id,
      'user_id', new.user_id,
      'storage_path', new.storage_path
    )
  );
  return new;
end;
$$;
revoke execute on function public.enqueue_extraction() from public, anon, authenticated;

create trigger receipts_enqueue_extraction
  after insert on public.receipts
  for each row execute function public.enqueue_extraction();

-- Worker RPCs: the Edge Function talks to pgmq through these (service_role only).
create or replace function public.queue_read_extraction(batch integer default 5)
returns setof pgmq.message_record
language sql
security definer
set search_path = ''
as $$
  select * from pgmq.read('extraction', 60, batch);
$$;

create or replace function public.queue_archive_extraction(msg_id bigint)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select pgmq.archive('extraction', msg_id);
$$;

revoke execute on function public.queue_read_extraction(integer) from public, anon, authenticated;
revoke execute on function public.queue_archive_extraction(bigint) from public, anon, authenticated;
grant execute on function public.queue_read_extraction(integer) to service_role;
grant execute on function public.queue_archive_extraction(bigint) to service_role;

-- Vault entries the cron jobs read (idempotent inserts).
-- NOTE: at apply time the second secret held the project's anon key (a
-- client-public JWT). It lives in Vault as `edge_anon_key`; this mirror file
-- redacts it so the repo never carries key material.
select vault.create_secret('https://pftpqgvapqydlyhvdctp.supabase.co/functions/v1/extract-receipt', 'edge_worker_url')
  where not exists (select 1 from vault.secrets where name = 'edge_worker_url');
select vault.create_secret(
  '<anon key inserted at apply time>',
  'edge_anon_key')
  where not exists (select 1 from vault.secrets where name = 'edge_anon_key');

-- Sweep: kick the worker every minute so email/offline captures drain even
-- with no client online. The worker is idempotent; extra kicks are no-ops.
select cron.schedule(
  'extraction-sweep',
  '* * * * *',
  $CRON$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'edge_worker_url'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'edge_anon_key')
    ),
    body := jsonb_build_object('source', 'cron')
  );
  $CRON$
);

-- Re-enqueue receipts stuck without a live message (lost enqueue, crashed
-- worker past retention). Never lose a capture.
select cron.schedule(
  'extraction-requeue-stale',
  '*/10 * * * *',
  $CRON$
  select pgmq.send('extraction', jsonb_build_object(
    'receipt_id', r.id, 'user_id', r.user_id, 'storage_path', r.storage_path))
  from public.receipts r
  where r.extraction_status in ('pending', 'processing')
    and r.updated_at < now() - interval '10 minutes'
    and not exists (
      select 1 from pgmq.q_extraction m
      where (m.message->>'receipt_id')::uuid = r.id
    );
  $CRON$
);