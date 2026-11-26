-- DropForeignKey
ALTER TABLE `inventorymovement` DROP FOREIGN KEY `InventoryMovement_activityId_fkey`;

-- AddForeignKey
ALTER TABLE `InventoryMovement` ADD CONSTRAINT `InventoryMovement_activityId_fkey` FOREIGN KEY (`activityId`) REFERENCES `OperationalActivity`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
