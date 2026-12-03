CREATE TABLE `Destination` (
  `id` VARCHAR(191) NOT NULL,
  `name` VARCHAR(191) NOT NULL,
  `slug` VARCHAR(191) NOT NULL,
  `summary` VARCHAR(500) NOT NULL,
  `isActive` BOOLEAN NOT NULL DEFAULT true,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `Destination_slug_key` (`slug`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `Package` (
  `id` VARCHAR(191) NOT NULL,
  `destinationId` VARCHAR(191) NOT NULL,
  `slug` VARCHAR(191) NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `summary` VARCHAR(500) NOT NULL,
  `description` TEXT NOT NULL,
  `durationDays` INTEGER NOT NULL,
  `durationNights` INTEGER NOT NULL,
  `pricePerPerson` DECIMAL(10, 2) NOT NULL,
  `currency` VARCHAR(3) NOT NULL DEFAULT 'INR',
  `imageUrl` VARCHAR(2048) NOT NULL,
  `imageAlt` VARCHAR(255) NOT NULL,
  `includedServices` JSON NOT NULL,
  `excludedServices` JSON NOT NULL,
  `isActive` BOOLEAN NOT NULL DEFAULT true,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `Package_slug_key` (`slug`),
  INDEX `Package_destinationId_isActive_idx` (`destinationId`, `isActive`),
  INDEX `Package_pricePerPerson_durationDays_idx` (`pricePerPerson`, `durationDays`),
  CONSTRAINT `Package_destinationId_fkey` FOREIGN KEY (`destinationId`) REFERENCES `Destination` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `PackageItinerary` (
  `id` VARCHAR(191) NOT NULL,
  `packageId` VARCHAR(191) NOT NULL,
  `dayNumber` INTEGER NOT NULL,
  `title` VARCHAR(191) NOT NULL,
  `description` TEXT NOT NULL,
  `activities` JSON NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `PackageItinerary_packageId_dayNumber_key` (`packageId`, `dayNumber`),
  INDEX `PackageItinerary_packageId_dayNumber_idx` (`packageId`, `dayNumber`),
  CONSTRAINT `PackageItinerary_packageId_fkey` FOREIGN KEY (`packageId`) REFERENCES `Package` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
