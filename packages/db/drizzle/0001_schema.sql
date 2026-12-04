CREATE TABLE `budget_parts` (
	`id` text PRIMARY KEY NOT NULL,
	`space_id` text NOT NULL,
	`owner_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`budget_id` text NOT NULL,
	`name` text NOT NULL,
	`share` text NOT NULL,
	`amount_paise` integer,
	`percent_bp` integer,
	`role` text NOT NULL,
	`target_paise` integer,
	`target_on` text,
	`sort_order` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `budget_parts_budget` ON `budget_parts` (`budget_id`,`sort_order`);--> statement-breakpoint
CREATE TABLE `budgets` (
	`id` text PRIMARY KEY NOT NULL,
	`space_id` text NOT NULL,
	`owner_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`income_paise` integer NOT NULL,
	`pay_day` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `log_entries` ADD `part_id` text;