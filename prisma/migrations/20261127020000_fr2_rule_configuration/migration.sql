ALTER TABLE `MaintenanceSchedule`
  ADD COLUMN `scheduleMode` VARCHAR(20) NOT NULL DEFAULT 'SCHEDULE',
  ADD COLUMN `conditionGroups` JSON NULL,
  ADD COLUMN `groupOperator` VARCHAR(3) NOT NULL DEFAULT 'AND',
  ADD COLUMN `instruction` TEXT NULL,
  ADD COLUMN `assignedToId` VARCHAR(30) NULL,
  ADD COLUMN `iterationCount` INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN `inventoryPlan` JSON NULL,
  ADD INDEX `MaintenanceSchedule_assignedToId_idx` (`assignedToId`);

ALTER TABLE `MaintenanceSchedule`
  ADD CONSTRAINT `MaintenanceSchedule_assignedToId_fkey`
  FOREIGN KEY (`assignedToId`) REFERENCES `User`(`id`)
  ON DELETE SET NULL ON UPDATE CASCADE;
