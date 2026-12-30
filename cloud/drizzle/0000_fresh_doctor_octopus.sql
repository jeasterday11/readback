CREATE TABLE `assignments` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`partner` text,
	`invite` text,
	`inviteUntil` integer,
	`title` text NOT NULL,
	`q` text NOT NULL,
	`w` text NOT NULL,
	`qlink` text,
	`wlink` text,
	`qtime` integer,
	`wtime` integer,
	`qanswers` text,
	`wanswers` text,
	`details` text NOT NULL,
	`created` integer NOT NULL,
	`expires` integer NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`review` text,
	`active` integer DEFAULT 1 NOT NULL,
	`mac` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `assignments_invite_unique` ON `assignments` (`invite`);--> statement-breakpoint
CREATE UNIQUE INDEX `assignments_qlink_unique` ON `assignments` (`qlink`);--> statement-breakpoint
CREATE UNIQUE INDEX `assignments_wlink_unique` ON `assignments` (`wlink`);--> statement-breakpoint
CREATE UNIQUE INDEX `assignments_mac_unique` ON `assignments` (`mac`);--> statement-breakpoint
CREATE TABLE `pairing` (
	`owner` text PRIMARY KEY NOT NULL,
	`code` text NOT NULL,
	`expiry` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `pairing_code_unique` ON `pairing` (`code`);