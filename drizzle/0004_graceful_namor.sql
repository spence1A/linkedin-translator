CREATE TABLE `translation_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`direction` enum('to_linkedin','from_linkedin') NOT NULL,
	`size` enum('small','medium','large') NOT NULL,
	`inputText` text NOT NULL,
	`outputText` text NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `translation_history_id` PRIMARY KEY(`id`)
);
