-- Create operational equipment catalogue and link it to operational activities.
CREATE TABLE `OperationalEquipment` (
  `id` VARCHAR(30) NOT NULL,
  `pondId` VARCHAR(30) NOT NULL,
  `code` VARCHAR(50) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `category` VARCHAR(80) NULL,
  `isActive` BOOLEAN NOT NULL DEFAULT true,
  `notes` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE INDEX `OperationalEquipment_pondId_code_key` (`pondId`, `code`),
  INDEX `OperationalEquipment_pondId_isActive_idx` (`pondId`, `isActive`),
  INDEX `OperationalEquipment_name_idx` (`name`),
  CONSTRAINT `OperationalEquipment_pondId_fkey`
    FOREIGN KEY (`pondId`) REFERENCES `Pond` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `OperationalActivity`
  ADD COLUMN `assignedEquipmentId` VARCHAR(30) NULL,
  ADD INDEX `OperationalActivity_assignedEquipmentId_status_idx` (`assignedEquipmentId`, `status`),
  ADD CONSTRAINT `OperationalActivity_assignedEquipmentId_fkey`
    FOREIGN KEY (`assignedEquipmentId`) REFERENCES `OperationalEquipment` (`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- Database-level guard: an activity cannot be assigned to a person and equipment at once.
ALTER TABLE `OperationalActivity`
  ADD CONSTRAINT `OperationalActivity_assignee_xor_chk`
  CHECK (`assignedToId` IS NULL OR `assignedEquipmentId` IS NULL);
