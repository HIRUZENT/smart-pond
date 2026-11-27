
-- Add FR-2 configuration fields to maintenance schedules.
-- iterationCount already exists in the current database.
ALTER TABLE `MaintenanceSchedule`
  ADD COLUMN `triggerMode` VARCHAR(20) NOT NULL DEFAULT 'SENSOR',
  ADD COLUMN `triggerConfig` JSON NULL,
  ADD COLUMN `procedureNote` TEXT NULL,
  ADD COLUMN `performerName` VARCHAR(120) NOT NULL DEFAULT 'Pengelola Tambak';

-- Store planned inventory allocation per maintenance schedule.
-- This table records planned input/output only; it does not mutate current stock.
CREATE TABLE `ScheduleInventoryAllocation` (
  `id` VARCHAR(30) NOT NULL,
  `scheduleId` VARCHAR(30) NOT NULL,
  `itemId` VARCHAR(30) NOT NULL,
  `type` ENUM('IN', 'OUT') NOT NULL,
  `quantity` DECIMAL(14,3) NOT NULL,
  `unitSnapshot` VARCHAR(30) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

  INDEX `ScheduleInventoryAllocation_scheduleId_idx` (`scheduleId`),
  INDEX `ScheduleInventoryAllocation_itemId_idx` (`itemId`),
  PRIMARY KEY (`id`),

  CONSTRAINT `ScheduleInventoryAllocation_scheduleId_fkey`
    FOREIGN KEY (`scheduleId`) REFERENCES `MaintenanceSchedule` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,

  CONSTRAINT `ScheduleInventoryAllocation_itemId_fkey`
    FOREIGN KEY (`itemId`) REFERENCES `InventoryItem` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
