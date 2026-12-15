CREATE TABLE `assets` (
	`sha256` text PRIMARY KEY NOT NULL,
	`mime` text NOT NULL,
	`size` integer NOT NULL,
	`downloaded_at` text
);
--> statement-breakpoint
CREATE TABLE `game_content` (
	`id` text PRIMARY KEY NOT NULL,
	`game_id` text NOT NULL,
	`data` text,
	`sort_order` integer NOT NULL,
	`version` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `game_content_game_idx` ON `game_content` (`game_id`,`sort_order`);--> statement-breakpoint
CREATE TABLE `games` (
	`id` text PRIMARY KEY NOT NULL,
	`slug` text NOT NULL,
	`type_id` text NOT NULL,
	`title` text NOT NULL,
	`description` text NOT NULL,
	`cover_sha256` text,
	`status` text NOT NULL,
	`sort_order` integer NOT NULL,
	`config` text,
	`version` integer NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `meta` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `play_events` (
	`id` text PRIMARY KEY NOT NULL,
	`game_id` text NOT NULL,
	`kind` text NOT NULL,
	`at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `play_events_at_idx` ON `play_events` (`at`);--> statement-breakpoint
CREATE TABLE `scores` (
	`id` text PRIMARY KEY NOT NULL,
	`game_id` text NOT NULL,
	`nickname` text NOT NULL,
	`points` integer NOT NULL,
	`played_at` text NOT NULL,
	`synced_at` text,
	`rejected_reason` text
);
--> statement-breakpoint
CREATE INDEX `scores_queue_idx` ON `scores` (`synced_at`,`played_at`);--> statement-breakpoint
CREATE INDEX `scores_ranking_idx` ON `scores` (`game_id`,`points`);--> statement-breakpoint
CREATE TABLE `sync_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`at` text NOT NULL,
	`level` text NOT NULL,
	`message` text NOT NULL
);
