CREATE TABLE `bs_comments` (
	`id` int AUTO_INCREMENT NOT NULL,
	`jobEntryId` int NOT NULL,
	`authorUserId` int NOT NULL,
	`relationshipType` enum('same_company','partner_company') NOT NULL,
	`commenterCompany` text NOT NULL,
	`overlapStart` varchar(20),
	`overlapEnd` varchar(20),
	`commentText` text NOT NULL,
	`verificationStatus` enum('unverified','verified') NOT NULL DEFAULT 'unverified',
	`verifierLinkedinUrl` text,
	`isHidden` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `bs_comments_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `comment_votes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`commentId` int NOT NULL,
	`voterUserId` int NOT NULL,
	`vote` enum('accurate','exaggerated') NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `comment_votes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `job_entries` (
	`id` int AUTO_INCREMENT NOT NULL,
	`profileId` int NOT NULL,
	`company` text NOT NULL,
	`title` text,
	`startDate` varchar(20),
	`endDate` varchar(20),
	`description` text,
	`entryHash` varchar(64) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `job_entries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `linkedin_profiles` (
	`id` int AUTO_INCREMENT NOT NULL,
	`linkedinSlug` varchar(255) NOT NULL,
	`fullUrl` text NOT NULL,
	`fullName` text,
	`headline` text,
	`profilePhotoUrl` text,
	`workExperienceJson` text,
	`scrapedByUserId` int,
	`scrapedAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `linkedin_profiles_id` PRIMARY KEY(`id`),
	CONSTRAINT `linkedin_profiles_linkedinSlug_unique` UNIQUE(`linkedinSlug`)
);
