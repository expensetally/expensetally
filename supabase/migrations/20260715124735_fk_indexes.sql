-- Covering indexes for all advisor-flagged foreign keys. user_id indexes also
-- serve the RLS predicate ((select auth.uid()) = user_id) on every client query.
create index bank_connection_events_connection_idx on public.bank_connection_events (connection_id);
create index bank_connection_events_user_idx on public.bank_connection_events (user_id);
create index bank_connections_user_idx on public.bank_connections (user_id);
create index budgets_category_idx on public.budgets (category_id);
create index expenses_category_idx on public.expenses (category_id);
create index expenses_receipt_idx on public.expenses (receipt_id);
create index expenses_transaction_idx on public.expenses (transaction_id);
create index inbound_emails_user_idx on public.inbound_emails (user_id);
create index match_proposals_duplicate_expense_idx on public.match_proposals (duplicate_expense_id);
create index match_proposals_transaction_idx on public.match_proposals (transaction_id);
create index match_proposals_user_idx on public.match_proposals (user_id);
create index merchant_rules_category_idx on public.merchant_rules (category_id);
create index receipts_inbound_email_idx on public.receipts (inbound_email_id);
create index receipts_user_idx on public.receipts (user_id);
create index report_expenses_expense_idx on public.report_expenses (expense_id);
create index report_expenses_user_idx on public.report_expenses (user_id);
create index reports_user_idx on public.reports (user_id);
create index sync_records_user_idx on public.sync_records (user_id);
create index transactions_user_idx on public.transactions (user_id);
