-- Rules that Prisma's schema language cannot express. The API checks all of
-- them first and answers with a readable message; these are the last line of
-- defence, and they also hold for anything that writes to the database directly.

-- Emails and names are unique whatever their capitals.
ALTER TABLE "users" ADD CONSTRAINT "users_email_lowercase" CHECK ("email" = lower("email"));
CREATE UNIQUE INDEX "accounts_user_lower_name_key" ON "accounts" ("user_id", lower("name"));
CREATE UNIQUE INDEX "categories_user_type_lower_name_key" ON "categories" ("user_id", "type", lower("name"));

-- Amounts are positive; direction lives in the type column.
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_amount_positive" CHECK ("amount" > 0);
ALTER TABLE "recurring_transactions" ADD CONSTRAINT "recurring_amount_positive" CHECK ("amount" > 0);
ALTER TABLE "account_transfers" ADD CONSTRAINT "transfers_amount_positive" CHECK ("amount" > 0);
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_limit_positive" CHECK ("total_limit" > 0);
ALTER TABLE "budget_items" ADD CONSTRAINT "budget_items_limit_positive" CHECK ("limit_amount" > 0);
ALTER TABLE "savings_goals" ADD CONSTRAINT "goals_target_positive" CHECK ("target_amount" > 0);
ALTER TABLE "savings_contributions" ADD CONSTRAINT "contributions_amount_positive" CHECK ("amount" > 0);

-- Shape rules.
ALTER TABLE "account_transfers" ADD CONSTRAINT "transfers_two_accounts" CHECK ("from_account_id" <> "to_account_id");
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_month_first_day" CHECK (EXTRACT(DAY FROM "month") = 1);
ALTER TABLE "budget_items" ADD CONSTRAINT "budget_items_expense_only" CHECK ("category_type" = 'EXPENSE');
ALTER TABLE "recurring_transactions" ADD CONSTRAINT "recurring_end_after_start" CHECK ("end_date" IS NULL OR "end_date" >= "start_date");
ALTER TABLE "user_settings" ADD CONSTRAINT "settings_reminder_days_range" CHECK ("reminder_days" BETWEEN 1 AND 14);
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_color_hex" CHECK ("color" ~ '^#[0-9a-f]{6}$');
ALTER TABLE "categories" ADD CONSTRAINT "categories_color_hex" CHECK ("color" ~ '^#[0-9a-f]{6}$');
ALTER TABLE "savings_goals" ADD CONSTRAINT "goals_color_hex" CHECK ("color" ~ '^#[0-9a-f]{6}$');

-- The same schedule cannot be active twice, which would record every payment twice.
CREATE UNIQUE INDEX "recurring_no_duplicates_key" ON "recurring_transactions"
  ("user_id", "account_id", "type", lower("title"), "amount", "frequency")
  WHERE "is_active";
