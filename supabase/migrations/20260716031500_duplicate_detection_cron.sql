-- Daily receipt-vs-receipt duplicate sweep (the per-save kick is the fast path;
-- this is the backstop). Never auto-deletes — only flags match_proposals.
select cron.schedule('detect-duplicates-sweep', '30 3 * * *', $CRON$
  select net.http_post(
    url := 'https://pftpqgvapqydlyhvdctp.supabase.co/functions/v1/detect-duplicates',
    headers := jsonb_build_object('Content-Type','application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name='edge_anon_key')),
    body := jsonb_build_object('source','cron'));
$CRON$);
