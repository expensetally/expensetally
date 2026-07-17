-- Reconcile every 15 min (teardown engine) and sync due connections every 30 min.
select cron.schedule('bank-reconcile-sweep', '*/15 * * * *', $CRON$
  select net.http_post(
    url := 'https://pftpqgvapqydlyhvdctp.supabase.co/functions/v1/bank-reconcile',
    headers := jsonb_build_object('Content-Type','application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='edge_anon_key')),
    body := jsonb_build_object('source','cron'));
$CRON$);
select cron.schedule('bank-sync-sweep', '*/30 * * * *', $CRON$
  select net.http_post(
    url := 'https://pftpqgvapqydlyhvdctp.supabase.co/functions/v1/bank-sync',
    headers := jsonb_build_object('Content-Type','application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='edge_anon_key')),
    body := jsonb_build_object('source','cron'));
$CRON$);
