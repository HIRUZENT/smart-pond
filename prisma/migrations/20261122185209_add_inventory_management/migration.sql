-- CreateTable
CREATE TABLE `InventoryItem` (
    `id` VARCHAR(30) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `unit` VARCHAR(30) NOT NULL,
    `currentStock` DECIMAL(14, 3) NOT NULL DEFAULT 0,
    `minimumStock` DECIMAL(14, 3) NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `InventoryItem_name_key`(`name`),
    INDEX `InventoryItem_isActive_idx`(`isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `InventoryMovement` (
    `id` VARCHAR(30) NOT NULL,
    `itemId` VARCHAR(30) NOT NULL,
    `activityId` VARCHAR(30) NOT NULL,
    `actorId` VARCHAR(30) NOT NULL,
    `pondId` VARCHAR(30) NULL,
    `type` ENUM('IN', 'OUT') NOT NULL,
    `source` ENUM('MANUAL', 'FEEDER') NOT NULL DEFAULT 'MANUAL',
    `quantity` DECIMAL(14, 3) NOT NULL,
    `unitSnapshot` VARCHAR(30) NOT NULL,
    `note` TEXT NULL,
    `externalExecutionId` VARCHAR(191) NULL,
    `occurredAt` DATETIME(3) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `InventoryMovement_externalExecutionId_key`(`externalExecutionId`),
    INDEX `InventoryMovement_itemId_occurredAt_idx`(`itemId`, `occurredAt`),
    INDEX `InventoryMovement_activityId_idx`(`activityId`),
    INDEX `InventoryMovement_actorId_occurredAt_idx`(`actorId`, `occurredAt`),
    INDEX `InventoryMovement_pondId_occurredAt_idx`(`pondId`, `occurredAt`),
    INDEX `InventoryMovement_type_occurredAt_idx`(`type`, `occurredAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `InventoryMovement` ADD CONSTRAINT `InventoryMovement_itemId_fkey` FOREIGN KEY (`itemId`) REFERENCES `InventoryItem`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InventoryMovement` ADD CONSTRAINT `InventoryMovement_activityId_fkey` FOREIGN KEY (`activityId`) REFERENCES `OperationalActivity`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InventoryMovement` ADD CONSTRAINT `InventoryMovement_actorId_fkey` FOREIGN KEY (`actorId`) REFERENCES `User`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `InventoryMovement` ADD CONSTRAINT `InventoryMovement_pondId_fkey` FOREIGN KEY (`pondId`) REFERENCES `Pond`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
