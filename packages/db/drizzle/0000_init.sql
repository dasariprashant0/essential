CREATE TABLE `alerts` (
	`key` text PRIMARY KEY NOT NULL,
	`item_id` text NOT NULL,
	`occurrence_on` text NOT NULL,
	`fire_at` text NOT NULL,
	`level` text NOT NULL,
	`os_request_code` integer NOT NULL,
	`state` text NOT NULL,
	`booked_at` text,
	`fired_at` text,
	`acknowledged_at` text
);
--> statement-breakpoint
CREATE INDEX `alerts_state_fire` ON `alerts` (`state`,`fire_at`);--> statement-breakpoint
CREATE INDEX `alerts_item_occurrence` ON `alerts` (`item_id`,`occurrence_on`);--> statement-breakpoint
CREATE TABLE `change_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`table_name` text NOT NULL,
	`row_id` text NOT NULL,
	`fields` text NOT NULL,
	`hlc` text NOT NULL,
	`space_id` text NOT NULL,
	`sent_at` text
);
--> statement-breakpoint
CREATE INDEX `change_log_unsent` ON `change_log` (`sent_at`,`hlc`);--> statement-breakpoint
CREATE TABLE `device_kv` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `fire_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`alert_key` text NOT NULL,
	`event` text NOT NULL,
	`at` text NOT NULL,
	`late_ms` integer,
	`reason` text
);
--> statement-breakpoint
CREATE INDEX `fire_log_key_at` ON `fire_log` (`alert_key`,`at`);--> statement-breakpoint
CREATE TABLE `items` (
	`id` text PRIMARY KEY NOT NULL,
	`space_id` text NOT NULL,
	`owner_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`template_id` text NOT NULL,
	`template_version` integer NOT NULL,
	`title` text NOT NULL,
	`fields` text NOT NULL,
	`schedule` text NOT NULL,
	`alert_rules` text NOT NULL,
	`money_direction` text,
	`amount_paise` integer,
	`person_id` text,
	`assignee_id` text,
	`backup_assignee_id` text,
	`status` text NOT NULL,
	`next_due_on` text,
	`notes` text
);
--> statement-breakpoint
CREATE INDEX `items_space_status_due` ON `items` (`space_id`,`status`,`next_due_on`);--> statement-breakpoint
CREATE TABLE `log_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`space_id` text NOT NULL,
	`owner_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`item_id` text,
	`occurrence_on` text,
	`occurred_at` text NOT NULL,
	`kind` text NOT NULL,
	`amount_paise` integer,
	`quantity` real,
	`category` text,
	`method` text,
	`note` text
);
--> statement-breakpoint
CREATE INDEX `log_item_occurrence` ON `log_entries` (`item_id`,`occurrence_on`);--> statement-breakpoint
CREATE INDEX `log_item_occurred` ON `log_entries` (`item_id`,`occurred_at`);--> statement-breakpoint
CREATE TABLE `people` (
	`id` text PRIMARY KEY NOT NULL,
	`space_id` text NOT NULL,
	`owner_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`name` text NOT NULL,
	`relation` text,
	`phone` text,
	`upi_id` text,
	`user_id` text
);
--> statement-breakpoint
CREATE INDEX `people_space` ON `people` (`space_id`,`name`);--> statement-breakpoint
CREATE TABLE `spaces` (
	`id` text PRIMARY KEY NOT NULL,
	`space_id` text NOT NULL,
	`owner_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`color` text
);
