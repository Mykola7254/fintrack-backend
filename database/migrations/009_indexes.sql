-- Індекси під найчастіші запити: список транзакцій, аналітика, бюджети
create index idx_transactions_user_date on transactions (user_id, transaction_date);
create index idx_transactions_user_category_date on transactions (user_id, category_id, transaction_date);
create index idx_budgets_user_period on budgets (user_id, start_date, end_date);
