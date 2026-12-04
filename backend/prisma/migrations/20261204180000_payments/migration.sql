CREATE TABLE `Payment` (
  `id` VARCHAR(191) NOT NULL,
  `bookingId` VARCHAR(191) NOT NULL,
  `provider` ENUM('RAZORPAY') NOT NULL DEFAULT 'RAZORPAY',
  `providerOrderId` VARCHAR(80) NULL,
  `providerPaymentId` VARCHAR(80) NULL,
  `amount` DECIMAL(12, 2) NOT NULL,
  `currency` VARCHAR(3) NOT NULL,
  `status` ENUM('CREATED', 'AUTHORIZED', 'CAPTURED', 'FAILED') NOT NULL DEFAULT 'CREATED',
  `failureCode` VARCHAR(100) NULL,
  `capturedAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `Payment_providerOrderId_key` (`providerOrderId`),
  UNIQUE INDEX `Payment_providerPaymentId_key` (`providerPaymentId`),
  INDEX `Payment_bookingId_createdAt_idx` (`bookingId`, `createdAt`),
  INDEX `Payment_bookingId_status_idx` (`bookingId`, `status`),
  CONSTRAINT `Payment_bookingId_fkey` FOREIGN KEY (`bookingId`) REFERENCES `Booking` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `PaymentWebhookEvent` (
  `id` VARCHAR(191) NOT NULL,
  `eventId` VARCHAR(120) NOT NULL,
  `eventType` VARCHAR(100) NOT NULL,
  `processedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE INDEX `PaymentWebhookEvent_eventId_key` (`eventId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
